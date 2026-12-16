import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ArrowRight, BellRing, CheckCircle2, Search, X } from 'lucide-react';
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
  createBlankAppState,
  subscribeToRoleCollections,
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

interface RealRecipient {
  uid?: string;
  email: string;
  name: string;
  role?: RoleId;
}

function getRealAdminRecipients(users: UserProfile[], excludeEmail?: string): RealRecipient[] {
  const cleanExclude = (excludeEmail ?? '').trim().toLowerCase();
  return users
    .filter(
      (u) =>
        u.role === ROLES.ADMIN_PLANIFICACION &&
        u.active !== false &&
        u.email.trim().toLowerCase() !== cleanExclude
    )
    .map((u) => ({
      uid: u.uid,
      email: u.email.trim().toLowerCase(),
      name: u.displayName,
      role: u.role,
    }));
}

function getRealGerenteRecipients(
  users: UserProfile[],
  gerenciaId: string,
  fallback?: { email?: string; name?: string }
): RealRecipient[] {
  const registered = users.filter(
    (u) => u.role === ROLES.GERENTE_AREA && u.active !== false && u.gerenciaId === gerenciaId
  );
  if (registered.length > 0) {
    return registered.map((u) => ({
      uid: u.uid,
      email: u.email.trim().toLowerCase(),
      name: u.displayName,
      role: u.role,
    }));
  }
  if (fallback?.email) {
    const clean = fallback.email.trim().toLowerCase();
    const byEmail = users.find((u) => u.email.trim().toLowerCase() === clean && u.active !== false);
    if (byEmail) {
      return [
        {
          uid: byEmail.uid,
          email: clean,
          name: byEmail.displayName,
          role: byEmail.role,
        },
      ];
    }
    return [
      {
        email: clean,
        name: fallback.name || 'Gerente de Área',
        role: ROLES.GERENTE_AREA,
      },
    ];
  }
  return [];
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [state, setState] = useState<AppState | null>(null);
  const [activeRoute, setActiveRoute] = useState<ModuleRoute>('dashboard');
  const [selectedDcToOpen, setSelectedDcToOpen] = useState<string | null>(null);
  const [selectedGerenciaToOpen, setSelectedGerenciaToOpen] = useState<string | null>(null);
  const [selectedThreadToOpen, setSelectedThreadToOpen] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [liveAlert, setLiveAlert] = useState<InternalNotification | null>(null);
  const [snapshotsReady, setSnapshotsReady] = useState(false);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifBaselineReadyRef = useRef<boolean>(false);
  const liveAlertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 4200);
  };

  useEffect(() => {
    seenNotifIdsRef.current = new Set();
    notifBaselineReadyRef.current = false;
    setSnapshotsReady(false);
    setLiveAlert(null);
  }, [user?.uid]);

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

  // Suscripción en tiempo real (`onSnapshot`) acotada estrictamente al rol y gerencia del usuario activo
  useEffect(() => {
    if (!user) {
      setState(null);
      return;
    }
    const unsub = subscribeToRoleCollections(
      user,
      (updater) => {
        setState((prev) => updater(prev ?? createBlankAppState([])));
      },
      () => {
        setSnapshotsReady(true);
      },
      (freshProfile) => {
        if (freshProfile.active === false || isUserAccessExpired(freshProfile.accessExpiresAt)) {
          void logoutSession();
          setUser(null);
          setState(null);
          setSessionNotice('Tu vigencia de acceso fue modificada o ha finalizado.');
          return;
        }
        setUser(freshProfile);
      }
    );
    return () => unsub();
  }, [user?.uid, user?.role, user?.gerenciaId, user?.positionId, user?.employeeId, user?.assignedDcId]);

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
    recipientUid?: string;
    recipientEmail: string;
    recipientRole?: RoleId;
    category: NotificationCategory;
    title: string;
    body: string;
    route: ModuleRoute;
    targetId?: string;
  }): InternalNotification | null => {
    if (!user) return null;
    const cleanRecipient = payload.recipientEmail.trim().toLowerCase();
    const notif: InternalNotification = {
      id: `ntf-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
      recipientUid: payload.recipientUid,
      recipientEmail: cleanRecipient,
      recipientRole: payload.recipientRole,
      senderUid: user.uid,
      senderName: user.displayName,
      senderEmail: user.email.trim().toLowerCase(),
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

  /**
   * Dispara en tiempo real BOTH una notificación (campana) AND un mensaje en Mensajería Interna
   * con enlace directo al documento para cada destinatario real en Firestore.
   */
  const dispatchBidirectionalAlerts = (payload: {
    recipients: RealRecipient[];
    category: NotificationCategory;
    title: string;
    body: string;
    route: ModuleRoute;
    targetId?: string;
    actionLabel?: string;
  }): { notifications: InternalNotification[]; messages: InternalMessage[] } => {
    if (!user) return { notifications: [], messages: [] };
    const myEmail = user.email.trim().toLowerCase();
    const seen = new Set<string>();
    const outNotifs: InternalNotification[] = [];
    const outMessages: InternalMessage[] = [];
    const now = new Date().toISOString();

    for (const r of payload.recipients) {
      const cleanEmail = r.email.trim().toLowerCase();
      if (!cleanEmail || cleanEmail === myEmail || seen.has(cleanEmail)) continue;
      seen.add(cleanEmail);

      const notif = createInternalNotification({
        recipientUid: r.uid,
        recipientEmail: cleanEmail,
        recipientRole: r.role,
        category: payload.category,
        title: payload.title,
        body: payload.body,
        route: payload.route,
        targetId: payload.targetId,
      });
      if (notif) outNotifs.push(notif);

      const msg: InternalMessage = {
        id: `msg-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
        threadId: buildThreadId(myEmail, cleanEmail),
        senderUid: user.uid,
        senderName: user.displayName,
        senderEmail: myEmail,
        senderRole: user.role,
        recipientUid: r.uid,
        recipientEmail: cleanEmail,
        recipientName: r.name,
        recipientRole: r.role,
        subject: payload.title,
        body: payload.body,
        actionRoute: payload.route,
        actionTargetId: payload.targetId,
        actionLabel: payload.actionLabel,
        createdAt: now,
        read: false,
      };
      void persistDocument('messages', msg.id, msg);
      outMessages.push(msg);
    }

    return { notifications: outNotifs, messages: outMessages };
  };

  const handleAuthenticated = (loggedUser: UserProfile) => {
    setSessionNotice(null);
    setUser(loggedUser);
    setActiveRoute(ROLE_META[loggedUser.role]?.defaultRoute ?? 'dashboard');
    showToast(`Bienvenido/a, ${loggedUser.displayName}. Sesión verificada.`);
  };

  const handleLogout = async () => {
    await logoutSession();
    setUser(null);
    setState(null);
    setGlobalSearch('');
    setSelectedDcToOpen(null);
    setSelectedGerenciaToOpen(null);
    setSelectedThreadToOpen(null);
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

  const handleOpenActionLink = (route: ModuleRoute, targetId?: string) => {
    if (!permissions) return;
    if (!permissions.modules.includes(route)) {
      showToast('Este documento corresponde a un módulo fuera de su rol.');
      return;
    }
    if (route === 'descripciones' && targetId) {
      setSelectedDcToOpen(targetId);
    } else if (route === 'organigrama' && targetId) {
      setSelectedGerenciaToOpen(targetId);
    } else if (route === 'mensajeria' && targetId) {
      setSelectedThreadToOpen(targetId);
    }
    setActiveRoute(route);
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

    const adminRecipients = getRealAdminRecipients(state.users, user.email);
    const alerts = dispatchBidirectionalAlerts({
      recipients: adminRecipients,
      category: 'validacion_org',
      title: `Organigrama validado por Gerencia: ${ger?.fullCode ?? gerenciaId}`,
      body: `${user.displayName} revisó, firmó y devolvió el organigrama de ${ger?.name ?? 'su área'} (${ger?.fullCode ?? ''}). Ya puede aprobarlo y publicarlo como versión vigente.`,
      route: 'organigrama',
      targetId: gerenciaId,
      actionLabel: 'Aprobar Organigrama validado',
    });

    const orgPatch = {
      managerValidation: validationObj,
      lastUpdated: sigPayload.signedAt,
      status: 'Revisado por Gerente (Listo para aprobar GH)',
    };
    void updateFirestoreDoc('gerencias', gerenciaId, orgPatch);

    updateState((prev) => {
      const nextGerencias = prev.gerencias.map((g) =>
        g.id === gerenciaId ? { ...g, ...orgPatch } : g
      );
      return {
        ...prev,
        gerencias: nextGerencias,
        notifications: [...alerts.notifications, ...prev.notifications],
        messages: [...prev.messages, ...alerts.messages],
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast('Firma de revisión estampada y notificada en tiempo real a Gestión Humana.');
  };

  const handleRequestOrgChartValidation = (gerenciaId: string) => {
    if (!user || !state) return;
    const ger = state.gerencias.find((g) => g.id === gerenciaId);
    if (!ger) return;
    const recipients = getRealGerenteRecipients(state.users, gerenciaId, {
      email: ger.managerEmail,
      name: ger.managerName,
    });
    if (recipients.length === 0) {
      showToast(`No se encontró un Gerente de Área registrado para ${ger.name}. Asígnelo en Usuarios y Accesos.`);
      return;
    }

    const nowMs = Date.now();
    const durationHours = 72;
    const expiresAtMs = nowMs + durationHours * 3600 * 1000;
    const expiresAtIso = new Date(expiresAtMs).toISOString();

    const createdGrants: TemporaryAccessGrant[] = recipients.map((r, idx) => {
      const grant: TemporaryAccessGrant = {
        id: `grant-${nowMs + idx}-${Math.floor(Math.random() * 999)}`,
        type: 'gerente_org_sign',
        targetUid: r.uid ?? null,
        targetEmail: r.email,
        targetName: r.name,
        targetRole: ROLES.GERENTE_AREA,
        gerenciaId: ger.id,
        dcId: ger.id,
        dcTitle: `Organigrama ${ger.fullCode} · ${ger.name}`,
        gerenciaName: ger.name,
        grantedBy: user.displayName,
        grantedAt: new Date(nowMs).toISOString(),
        expiresAt: expiresAtIso,
        active: true,
        reason: 'Permiso 1: Validación y firma digital del Organigrama de su gerencia.',
        accessToken: `LS-ORG-${Math.floor(1000 + Math.random() * 8999)}`,
      };
      void persistDocument('temporaryAccess', grant.id, grant);
      return grant;
    });

    const alerts = dispatchBidirectionalAlerts({
      recipients,
      category: 'validacion_org',
      title: `Permiso 1 habilitado · Firma de Organigrama ${ger.fullCode}`,
      body: `${user.displayName} te habilitó el permiso temporal (${durationHours}h) para revisar y añadir tu firma digital de validación en el organigrama de ${ger.name} (${ger.fullCode}).`,
      route: 'organigrama',
      targetId: ger.id,
      actionLabel: 'Abrir Organigrama para validar y firmar',
    });

    const auditEntry = logAudit(
      'ORGANIGRAMA_PERMISO_FIRMA_HABILITADO',
      'Organigrama',
      ger.fullCode,
      `Habilitó Permiso 1 (Validación y Firma de Organigrama ${ger.fullCode}) a ${recipients.map((r) => r.email).join(', ')}.`
    );

    const orgPatch = {
      status: 'Pendiente validación gerencial',
      lastUpdated: new Date(nowMs).toISOString(),
      managerSignAllowedUntilMs: expiresAtMs,
    };
    void updateFirestoreDoc('gerencias', gerenciaId, orgPatch);

    updateState((prev) => ({
      ...prev,
      gerencias: prev.gerencias.map((g) => (g.id === gerenciaId ? { ...g, ...orgPatch } : g)),
      temporaryAccess: [...createdGrants, ...prev.temporaryAccess],
      notifications: [...alerts.notifications, ...prev.notifications],
      messages: [...prev.messages, ...alerts.messages],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));

    showToast(
      `Permiso 1 de firma de Organigrama habilitado y notificado a ${recipients.map((r) => `${r.name} (${r.email})`).join(', ')}.`
    );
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
      const updatedGer = nextGerencias.find((g) => g.id === newPos.gerenciaId);
      if (updatedGer) void persistDocument('gerencias', updatedGer.id, updatedGer);
      return {
        ...prev,
        positions: [...prev.positions, newPos],
        gerencias: nextGerencias,
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast(`Cargo ${newPos.code} registrado en el organigrama. El indicador "DC faltantes" fue actualizado.`);
  };

  const handleDeletePosition = async (positionId: string, opts?: { deleteLinkedDC?: boolean }) => {
    if (!user || !state) return;
    const targetPos = state.positions.find((p) => p.id === positionId);
    if (!targetPos) return;

    const shouldDeleteDC = opts?.deleteLinkedDC !== false;
    const linkedDC = targetPos.dcId
      ? state.jobDescriptions.find((d) => d.id === targetPos.dcId)
      : state.jobDescriptions.find((d) => d.positionId === positionId);
    const childPositions = state.positions.filter((p) => p.parentId === positionId);
    const linkedEmployees = state.employees.filter((e) => e.positionId === positionId);
    const linkedGrants = linkedDC
      ? state.temporaryAccess.filter((g) => g.dcId === linkedDC.id && g.active)
      : [];

    // 1. Re-vincular subordinados directos al padre del cargo eliminado para no romper la jerarquía
    for (const child of childPositions) {
      await updateFirestoreDoc('positions', child.id, { parentId: targetPos.parentId ?? null });
    }

    // 2. Eliminar el cargo en Firestore
    await deleteFirestoreDoc('positions', positionId);

    // 3. Eliminar o desvincular la DC asociada y revocar permisos temporales huérfanos
    if (linkedDC && shouldDeleteDC) {
      await deleteFirestoreDoc('jobDescriptions', linkedDC.id);
      for (const g of linkedGrants) {
        await updateFirestoreDoc('temporaryAccess', g.id, { active: false });
      }
    } else if (linkedDC && !shouldDeleteDC && user.role === ROLES.ADMIN_PLANIFICACION) {
      await updateFirestoreDoc('jobDescriptions', linkedDC.id, { positionId: '' });
    }

    // 4. Desvincular empleados asociados sin borrar sus fichas (solo si el usuario tiene permiso sobre employees)
    if (user.role === ROLES.ADMIN_PLANIFICACION) {
      for (const emp of linkedEmployees) {
        await updateFirestoreDoc('employees', emp.id, {
          positionId: '',
          positionCode: '',
          positionTitle: '',
        });
      }
    }

    const auditEntry = logAudit(
      'CARGO_ELIMINADO',
      'Organigrama',
      targetPos.code,
      `Eliminó el cargo "${targetPos.title}" (${targetPos.code})${
        linkedDC && shouldDeleteDC ? ` junto con su DC ${linkedDC.sgiCode}` : ''
      }. Subordinados reasignados: ${childPositions.length}.`
    );

    const adminAlerts =
      user.role !== ROLES.ADMIN_PLANIFICACION
        ? dispatchBidirectionalAlerts({
            recipients: getRealAdminRecipients(state.users, user.email),
            category: 'validacion_org',
            title: `Cargo eliminado por ${ROLE_META[user.role].shortLabel}: ${targetPos.code}`,
            body: `${user.displayName} eliminó el cargo "${targetPos.title}" (${targetPos.code})${
              linkedDC && shouldDeleteDC ? ` junto con su DC ${linkedDC.sgiCode}` : ''
            }.`,
            route: 'organigrama',
            targetId: targetPos.gerenciaId,
            actionLabel: 'Consultar Organigrama actualizado',
          })
        : { notifications: [], messages: [] };

    updateState((prev) => ({
      ...prev,
      positions: prev.positions
        .filter((p) => p.id !== positionId)
        .map((p) => (p.parentId === positionId ? { ...p, parentId: targetPos.parentId ?? null } : p)),
      jobDescriptions:
        linkedDC && shouldDeleteDC
          ? prev.jobDescriptions.filter((d) => d.id !== linkedDC.id)
          : linkedDC
            ? prev.jobDescriptions.map((d) => (d.id === linkedDC.id ? { ...d, positionId: '' } : d))
            : prev.jobDescriptions,
      employees: prev.employees.map((e) =>
        e.positionId === positionId ? { ...e, positionId: '', positionCode: '', positionTitle: '' } : e
      ),
      temporaryAccess:
        linkedDC && shouldDeleteDC
          ? prev.temporaryAccess.map((g) => (g.dcId === linkedDC.id ? { ...g, active: false } : g))
          : prev.temporaryAccess,
      notifications: [...adminAlerts.notifications, ...prev.notifications],
      messages: [...prev.messages, ...adminAlerts.messages],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));

    showToast(
      `Cargo ${targetPos.code} (${targetPos.title}) eliminado del organigrama y métricas actualizadas.`
    );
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
      void updateFirestoreDoc('positions', pos.id, { dcId: newDcId });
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

  const handleDeleteDC = async (dcId: string) => {
    if (!state) return;
    const targetDC = state.jobDescriptions.find((d) => d.id === dcId);
    if (!targetDC) return;

    const affectedPositions = state.positions.filter(
      (p) => p.dcId === dcId || p.id === targetDC.positionId
    );
    const affectedGrants = state.temporaryAccess.filter((g) => g.dcId === dcId && g.active);

    await deleteFirestoreDoc('jobDescriptions', dcId);
    for (const p of affectedPositions) {
      await updateFirestoreDoc('positions', p.id, { dcId: null });
    }
    for (const g of affectedGrants) {
      await updateFirestoreDoc('temporaryAccess', g.id, { active: false });
    }

    const auditEntry = logAudit(
      'DC_ELIMINADA',
      'Descripción de Cargo',
      targetDC.sgiCode,
      `Eliminó la Descripción de Cargo "${targetDC.title}" (${targetDC.sgiCode} · ${targetDC.version}).${
        affectedPositions.length > 0 ? ' Cargo devuelto a estatus "DC faltante por crear".' : ''
      }`
    );

    const adminAlerts =
      user && user.role !== ROLES.ADMIN_PLANIFICACION
        ? dispatchBidirectionalAlerts({
            recipients: getRealAdminRecipients(state.users, user.email),
            category: 'validacion_dc',
            title: `DC eliminada por ${ROLE_META[user.role].shortLabel}: ${targetDC.sgiCode}`,
            body: `${user.displayName} eliminó "${targetDC.title}" (${targetDC.sgiCode} · ${targetDC.version}).${
              affectedPositions.length > 0 ? ' El cargo volvió a estatus "DC faltante por crear".' : ''
            }`,
            route: 'descripciones',
            actionLabel: 'Consultar Descripciones de Cargo',
          })
        : { notifications: [], messages: [] };

    updateState((prev) => ({
      ...prev,
      jobDescriptions: prev.jobDescriptions.filter((d) => d.id !== dcId),
      positions: prev.positions.map((p) =>
        p.dcId === dcId || p.id === targetDC.positionId ? { ...p, dcId: null } : p
      ),
      temporaryAccess: prev.temporaryAccess.map((g) =>
        g.dcId === dcId ? { ...g, active: false } : g
      ),
      notifications: [...adminAlerts.notifications, ...prev.notifications],
      messages: [...prev.messages, ...adminAlerts.messages],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));

    showToast(
      `Descripción de Cargo ${targetDC.sgiCode} eliminada.${
        affectedPositions.length > 0 ? ' El cargo volvió a "DC faltante por crear".' : ''
      }`
    );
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

    const nextStatus = isManagerEdit ? DC_STATUSES.ACTUALIZACION : updatedDraft.status;
    const finalDC: JobDescription = {
      ...updatedDraft,
      status: nextStatus,
      updatedAt: timestamp,
      managerChangeLogs: [...newManagerDiffs, ...original.managerChangeLogs],
    };

    const auditEntry = logAudit(
      isManagerEdit ? 'DC_EDITADA_GERENTE_PASO_A' : 'DC_ACTUALIZADA_ADMIN',
      'Descripción de Cargo',
      finalDC.sgiCode,
      isManagerEdit
        ? `Gerente envió edición (Paso A) con ${newManagerDiffs.length} apartado(s) modificados: ${newManagerDiffs.map((c) => c.fieldLabel).join(', ') || 'Sin cambios'}.`
        : `Gestión Humana guardó ${finalDC.sgiCode} (${finalDC.version}) · Estatus: ${finalDC.status}.`
    );

    const adminAlerts = isManagerEdit
      ? dispatchBidirectionalAlerts({
          recipients: getRealAdminRecipients(state.users, user.email),
          category: 'validacion_dc',
          title: `Edición de DC enviada por Gerencia (Paso A): ${finalDC.sgiCode}`,
          body: `${user.displayName} editó y devolvió "${finalDC.title}" (${finalDC.sgiCode}) a Gestión Humana · ${
            newManagerDiffs.length > 0
              ? `${newManagerDiffs.length} apartado(s) modificados: ${newManagerDiffs.map((c) => c.fieldLabel).join(', ')}.`
              : 'Sin modificaciones de texto.'
          } Revise los cambios y habilite el Paso B (Permiso de Firma) al Gerente.`,
          route: 'descripciones',
          targetId: finalDC.id,
          actionLabel: 'Revisar edición y habilitar firma (Paso B)',
        })
      : { notifications: [], messages: [] };

    if (isManagerEdit) {
      // Actualización estrictamente acotada a campos de contenido permitidos en firestore.rules (Paso A)
      await updateFirestoreDoc('jobDescriptions', finalDC.id, {
        suplente: finalDC.suplente ?? '',
        sede: finalDC.sede,
        reportsTo: finalDC.reportsTo,
        purpose: finalDC.purpose,
        finalidades: finalDC.finalidades,
        naturalezaAlcance: finalDC.naturalezaAlcance,
        relaciones: finalDC.relaciones,
        perfil: finalDC.perfil,
        managerChangeLogs: finalDC.managerChangeLogs,
        status: finalDC.status,
        updatedAt: finalDC.updatedAt,
      });
    } else {
      await persistDocument('jobDescriptions', finalDC.id, finalDC);
    }

    updateState((prev) => ({
      ...prev,
      jobDescriptions: prev.jobDescriptions.map((d) => (d.id === finalDC.id ? finalDC : d)),
      notifications: [...adminAlerts.notifications, ...prev.notifications],
      messages: [...prev.messages, ...adminAlerts.messages],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));

    showToast(
      isManagerEdit
        ? `Edición enviada a Gestión Humana (${newManagerDiffs.length} apartado(s) registrados). Cuando GH valide, se habilitará tu firma final.`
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

    const dcSignPatch = {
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
    const updatedDC: JobDescription = { ...dc, ...dcSignPatch };

    const auditEntry = logAudit(
      'DC_FIRMADA_GERENTE_PASO_B',
      'Descripción de Cargo',
      dc.sgiCode,
      `${user.displayName} estampó firma de aprobación "Revisado y Aprobado por" (Paso B) en ${dc.sgiCode} (${dc.version}).`
    );

    const adminAlerts = dispatchBidirectionalAlerts({
      recipients: getRealAdminRecipients(state.users, user.email),
      category: 'validacion_dc',
      title: `DC firmada y aprobada por Gerente (Paso B): ${dc.sgiCode}`,
      body: `${user.displayName} añadió su firma en "Revisado y Aprobado por" para "${dc.title}" (${dc.sgiCode} · ${dc.version}). Nuevo estatus: ${updatedDC.status}.`,
      route: 'descripciones',
      targetId: dc.id,
      actionLabel: 'Ver DC aprobada por Gerente',
    });

    await updateFirestoreDoc('jobDescriptions', dcId, dcSignPatch);

    updateState((prev) => ({
      ...prev,
      jobDescriptions: prev.jobDescriptions.map((d) => (d.id === dcId ? updatedDC : d)),
      notifications: [...adminAlerts.notifications, ...prev.notifications],
      messages: [...prev.messages, ...adminAlerts.messages],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`Firma "Revisado y Aprobado por" registrada en ${dc.sgiCode} y notificada a Gestión Humana.`);
  };

  const handleSignDCByEmployee = async (dcId: string, employeeId: string, sigPayload: SignaturePayload) => {
    if (!user || !state) return;
    const dc = state.jobDescriptions.find((d) => d.id === dcId);
    const emp = state.employees.find((e) => e.id === employeeId);
    if (!dc) return;

    const signerEmployeeId = emp?.id ?? employeeId;
    const signerFullName = emp?.fullName ?? user.displayName;
    const signerCi = emp?.ci ?? user.ci ?? '—';
    const signerEmail = (emp?.email ?? user.email).trim().toLowerCase();

    const signatureUrl = await uploadSignatureImage(user.uid, `dc_emp_${dcId}_${signerEmployeeId}`, sigPayload.signatureDataUrl);
    const newSigRecord = {
      employeeId: signerEmployeeId,
      employeeName: signerFullName,
      ci: signerCi,
      email: signerEmail,
      signedAt: sigPayload.signedAt,
      signatureDataUrl: signatureUrl,
      hash: sigPayload.hash,
    };

    const nextSigs = [
      ...dc.collaboratorSignatures.filter((s) => s.employeeId !== signerEmployeeId),
      newSigRecord,
    ];
    const totalOcc = state.employees.filter((e) => e.positionId === dc.positionId).length;
    const allSigned = totalOcc > 0 ? nextSigs.length >= totalOcc : nextSigs.length > 0;

    const collabPatch = {
      collaboratorSignatures: nextSigs,
      status: allSigned && dc.managerValidation.validated ? DC_STATUSES.VIGENTE : dc.status,
      updatedAt: sigPayload.signedAt,
    };
    const updatedDC: JobDescription = { ...dc, ...collabPatch };

    const auditEntry = logAudit(
      'DC_FIRMADA_OCUPANTE',
      'Descripción de Cargo',
      dc.sgiCode,
      `${signerFullName} estampó firma digital en recuadro "Ocupante" (${sigPayload.hash}).`
    );

    const adminAlerts = dispatchBidirectionalAlerts({
      recipients: getRealAdminRecipients(state.users, user.email),
      category: 'firma_dc',
      title: `DC firmada por colaborador: ${dc.sgiCode}`,
      body: `${signerFullName} registró su firma digital de aceptación en "${dc.title}" (${dc.sgiCode}) · Sello: ${sigPayload.hash}.`,
      route: 'descripciones',
      targetId: dc.id,
      actionLabel: 'Ver DC firmada',
    });

    await updateFirestoreDoc('jobDescriptions', dcId, collabPatch);
    if (emp) {
      void updateFirestoreDoc('employees', emp.id, {
        dcSigned: true,
        dcSignedAt: sigPayload.signedAt,
      });
    }

    updateState((prev) => ({
      ...prev,
      jobDescriptions: prev.jobDescriptions.map((d) => (d.id === dcId ? updatedDC : d)),
      employees: prev.employees.map((e) =>
        e.id === signerEmployeeId ? { ...e, dcSigned: true, dcSignedAt: sigPayload.signedAt } : e
      ),
      notifications: [...adminAlerts.notifications, ...prev.notifications],
      messages: [...prev.messages, ...adminAlerts.messages],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`Firma digital de Ocupante registrada (${sigPayload.hash}) y notificada a Gestión Humana.`);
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
    const managerMessages: InternalMessage[] = [];

    const notifyGerenciaManagers = (ger: {
      id: string;
      fullCode: string;
      name: string;
      managerEmail: string;
      managerName: string;
    }) => {
      const recipients = getRealGerenteRecipients(state.users, ger.id, {
        email: ger.managerEmail,
        name: ger.managerName,
      });
      if (recipients.length === 0) return;
      const alerts = dispatchBidirectionalAlerts({
        recipients,
        category: 'validacion_org',
        title: `Organigrama ${ger.fullCode} listo para validación`,
        body: `Se actualizó la nómina de ${ger.name}. Revise la estructura de su gerencia y registre su firma de validación.`,
        route: 'organigrama',
        targetId: ger.id,
        actionLabel: 'Abrir Organigrama para validar',
      });
      managerNotifications.push(...alerts.notifications);
      managerMessages.push(...alerts.messages);
    };

    for (const newGer of reconciliation.newGerenciasToCreate) {
      notifyGerenciaManagers(newGer);
    }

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
        notifyGerenciaManagers(updatedGer);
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
        messages: [...prev.messages, ...managerMessages],
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });

    showToast(
      reconciliation.filledVacancies.length > 0
        ? `Nómina aplicada: ${reconciliation.filledVacancies.length} vacante(s) cubierta(s) y organigrama actualizado.`
        : `Nómina aplicada: ${reconciliation.newPositionsToCreate.length} cargos creados en el organigrama.`
    );
  };

  const syncGrantWindowToEntity = (
    grantsList: TemporaryAccessGrant[],
    type: TemporaryAccessGrant['type'],
    entityId: string
  ) => {
    const now = Date.now();
    const maxExpMs = grantsList
      .filter((x) => {
        if (!x.active || x.type !== type) return false;
        const matchId = type === 'gerente_org_sign' ? (x.gerenciaId === entityId || x.dcId === entityId) : x.dcId === entityId;
        if (!matchId) return false;
        const ts = new Date(x.expiresAt).getTime();
        return ts > now;
      })
      .reduce((acc, x) => Math.max(acc, new Date(x.expiresAt).getTime()), 0);

    if (type === 'gerente_org_sign') {
      void updateFirestoreDoc('gerencias', entityId, { managerSignAllowedUntilMs: maxExpMs });
    } else if (type === 'gerente_dc_edit') {
      void updateFirestoreDoc('jobDescriptions', entityId, { managerEditAllowedUntilMs: maxExpMs });
    } else if (type === 'gerente_dc_sign') {
      void updateFirestoreDoc('jobDescriptions', entityId, { managerSignAllowedUntilMs: maxExpMs });
    } else if (type === 'colaborador_dc_sign') {
      void updateFirestoreDoc('jobDescriptions', entityId, { collaboratorSignAllowedUntilMs: maxExpMs });
    }
  };

  const handleGrantAccess = (input: NewTempAccessInput) => {
    if (!user || !state) return;
    const nowMs = Date.now();
    const expiresAtMs = nowMs + input.durationHours * 3600 * 1000;
    const expiresAtIso = new Date(expiresAtMs).toISOString();
    const tokenPrefix =
      input.type === 'gerente_org_sign'
        ? 'LS-ORG'
        : input.type === 'gerente_dc_edit'
          ? 'LS-EDI'
          : input.type === 'gerente_dc_sign'
            ? 'LS-APR'
            : 'LS-SIGN';
    const cleanInputEmail = input.targetEmail.trim().toLowerCase();

    const targetDc = state.jobDescriptions.find((d) => d.id === input.dcId);
    const resolvedGerenciaId = input.gerenciaId ?? targetDc?.gerenciaId ?? null;

    // Resolver usuario real registrado en Firestore (`uid` y `email`) para entrega exacta en tiempo real
    const isGerenteGrant =
      input.type === 'gerente_org_sign' ||
      input.type === 'gerente_dc_edit' ||
      input.type === 'gerente_dc_sign';

    const matchedUser =
      (input.targetUid ? state.users.find((u) => u.uid === input.targetUid) : undefined) ??
      state.users.find((u) => u.email.trim().toLowerCase() === cleanInputEmail) ??
      (isGerenteGrant && resolvedGerenciaId
        ? state.users.find(
            (u) =>
              u.role === ROLES.GERENTE_AREA &&
              u.active !== false &&
              u.gerenciaId === resolvedGerenciaId
          )
        : undefined) ??
      (input.type === 'colaborador_dc_sign' && input.employeeId
        ? state.users.find(
            (u) => u.role === ROLES.COLABORADOR && u.active !== false && u.employeeId === input.employeeId
          )
        : undefined);

    const resolvedEmail = (matchedUser?.email ?? cleanInputEmail).trim().toLowerCase();
    const resolvedUid = matchedUser?.uid ?? input.targetUid ?? null;
    const resolvedName = matchedUser?.displayName ?? input.targetName;

    // Sincronizar perfil del colaborador con su DC y cargo exactos (solo lectura y firma de SU DC)
    if (input.type === 'colaborador_dc_sign' && matchedUser && targetDc) {
      const profilePatch: Partial<
        Pick<UserProfile, 'gerenciaId' | 'positionId' | 'assignedDcId' | 'employeeId'>
      > = {
        gerenciaId: targetDc.gerenciaId,
        positionId: targetDc.positionId,
        assignedDcId: targetDc.id,
      };
      if (input.employeeId && !matchedUser.employeeId) {
        profilePatch.employeeId = input.employeeId;
      }
      void updateUserAccessProfile(matchedUser.uid, profilePatch);
    }

    const newGrant: TemporaryAccessGrant = {
      id: `grant-${nowMs}-${Math.floor(Math.random() * 999)}`,
      type: input.type,
      targetUid: resolvedUid,
      targetEmail: resolvedEmail,
      targetName: resolvedName,
      targetRole: input.targetRole,
      employeeId: input.employeeId ?? matchedUser?.employeeId ?? null,
      gerenciaId: resolvedGerenciaId,
      dcId: input.dcId,
      dcTitle: input.dcTitle,
      gerenciaName: input.gerenciaName,
      grantedBy: user.displayName,
      grantedAt: new Date(nowMs).toISOString(),
      expiresAt: expiresAtIso,
      active: true,
      reason: input.reason,
      accessToken: `${tokenPrefix}-${Math.floor(1000 + Math.random() * 8999)}`,
    };

    // Actualizar ventanas de permiso en Firestore para cumplimiento estricto en firestore.rules
    const revokedEditGrantIds: string[] = [];
    if (input.type === 'gerente_org_sign' && resolvedGerenciaId) {
      void updateFirestoreDoc('gerencias', resolvedGerenciaId, {
        status: 'Pendiente validación gerencial',
        lastUpdated: new Date(nowMs).toISOString(),
        managerSignAllowedUntilMs: expiresAtMs,
      });
    } else if (input.type === 'gerente_dc_edit' && targetDc) {
      void updateFirestoreDoc('jobDescriptions', targetDc.id, {
        managerEditAllowedUntilMs: expiresAtMs,
        updatedAt: new Date(nowMs).toISOString(),
      });
    } else if (input.type === 'gerente_dc_sign' && targetDc) {
      // Al avanzar a Paso B (Firma), cerrar ventanas de edición Paso A abiertas en esta DC
      for (const existing of state.temporaryAccess) {
        if (existing.type === 'gerente_dc_edit' && existing.dcId === targetDc.id && existing.active) {
          revokedEditGrantIds.push(existing.id);
          void updateFirestoreDoc('temporaryAccess', existing.id, { active: false });
        }
      }
      void updateFirestoreDoc('jobDescriptions', targetDc.id, {
        managerEditAllowedUntilMs: 0,
        managerSignAllowedUntilMs: expiresAtMs,
        status: DC_STATUSES.PENDIENTE_VALIDACION,
        updatedAt: new Date(nowMs).toISOString(),
      });
    } else if (input.type === 'colaborador_dc_sign' && targetDc) {
      void updateFirestoreDoc('jobDescriptions', targetDc.id, {
        collaboratorSignAllowedUntilMs: expiresAtMs,
        updatedAt: new Date(nowMs).toISOString(),
      });
    }

    const auditCodeMap: Record<TemporaryAccessGrant['type'], string> = {
      gerente_org_sign: 'PERMISO_1_ORG_GERENTE',
      gerente_dc_edit: 'PERMISO_2A_EDICION_DC_GERENTE',
      gerente_dc_sign: 'PERMISO_2B_FIRMA_DC_GERENTE',
      colaborador_dc_sign: 'PERMISO_FIRMA_COLABORADOR',
    };
    const auditEntry = logAudit(
      auditCodeMap[input.type],
      'Acceso Temporal',
      newGrant.accessToken,
      `Habilitó acceso temporal (${input.durationHours}h · ${auditCodeMap[input.type]}) a ${resolvedName} (${resolvedEmail}) sobre "${input.dcTitle}".`
    );

    const alertConfig =
      input.type === 'gerente_org_sign'
        ? {
            category: 'validacion_org' as NotificationCategory,
            title: `Permiso 1 · Firma de Organigrama habilitada: ${input.dcTitle}`,
            body: `${user.displayName} te habilitó acceso temporal (${input.durationHours}h) para revisar y añadir tu firma digital de validación en "${input.dcTitle}". Motivo: ${input.reason}`,
            route: 'organigrama' as ModuleRoute,
            targetId: resolvedGerenciaId ?? input.dcId,
            actionLabel: 'Abrir Organigrama para validar y firmar',
          }
        : input.type === 'gerente_dc_edit'
          ? {
              category: 'validacion_dc' as NotificationCategory,
              title: `Paso A · Edición de DC habilitada: ${input.dcTitle}`,
              body: `${user.displayName} te habilitó permiso de edición (${input.durationHours}h) sobre "${input.dcTitle}". Edita el contenido y envíalo a Gestión Humana para revisión antes de la firma final. Motivo: ${input.reason}`,
              route: 'descripciones' as ModuleRoute,
              targetId: input.dcId,
              actionLabel: 'Abrir DC para editar (Paso A)',
            }
          : input.type === 'gerente_dc_sign'
            ? {
                category: 'validacion_dc' as NotificationCategory,
                title: `Paso B · Firma de Aprobación DC habilitada: ${input.dcTitle}`,
                body: `${user.displayName} revisó y validó "${input.dcTitle}" y habilitó tu permiso (${input.durationHours}h) para añadir tu firma en "Revisado y Aprobado por".`,
                route: 'descripciones' as ModuleRoute,
                targetId: input.dcId,
                actionLabel: 'Abrir DC para firmar aprobación (Paso B)',
              }
            : {
                category: 'firma_dc' as NotificationCategory,
                title: `Descripción de Cargo lista para firma: ${input.dcTitle}`,
                body: `${user.displayName} habilitó tu acceso de solo lectura y firma (${input.durationHours}h) para revisar y firmar digitalmente tu Descripción de Cargo "${input.dcTitle}".`,
                route: 'mi-dc' as ModuleRoute,
                targetId: input.dcId,
                actionLabel: 'Abrir y firmar mi Descripción de Cargo',
              };

    const alerts = dispatchBidirectionalAlerts({
      recipients: [
        {
          uid: resolvedUid ?? undefined,
          email: resolvedEmail,
          name: resolvedName,
          role: input.targetRole,
        },
      ],
      ...alertConfig,
    });

    updateState((prev) => {
      void persistDocument('temporaryAccess', newGrant.id, newGrant);
      return {
        ...prev,
        gerencias:
          input.type === 'gerente_org_sign' && resolvedGerenciaId
            ? prev.gerencias.map((g) =>
                g.id === resolvedGerenciaId
                  ? {
                      ...g,
                      status: 'Pendiente validación gerencial',
                      lastUpdated: new Date(nowMs).toISOString(),
                      managerSignAllowedUntilMs: expiresAtMs,
                    }
                  : g
              )
            : prev.gerencias,
        jobDescriptions: targetDc
          ? prev.jobDescriptions.map((d) => {
              if (d.id !== targetDc.id) return d;
              if (input.type === 'gerente_dc_edit') {
                return { ...d, managerEditAllowedUntilMs: expiresAtMs };
              }
              if (input.type === 'gerente_dc_sign') {
                return {
                  ...d,
                  managerEditAllowedUntilMs: 0,
                  managerSignAllowedUntilMs: expiresAtMs,
                  status: DC_STATUSES.PENDIENTE_VALIDACION,
                };
              }
              if (input.type === 'colaborador_dc_sign') {
                return { ...d, collaboratorSignAllowedUntilMs: expiresAtMs };
              }
              return d;
            })
          : prev.jobDescriptions,
        temporaryAccess: [
          newGrant,
          ...prev.temporaryAccess.map((g) =>
            revokedEditGrantIds.includes(g.id) ? { ...g, active: false } : g
          ),
        ],
        notifications: [...alerts.notifications, ...prev.notifications],
        messages: [...prev.messages, ...alerts.messages],
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast(
      `Permiso habilitado, notificación y mensaje enviados a ${resolvedName} (${resolvedEmail}).`
    );
  };

  const handleQuickGrantManagerDCStage = (
    dcId: string,
    stage: 'gerente_dc_edit' | 'gerente_dc_sign'
  ) => {
    if (!state) return;
    const dc = state.jobDescriptions.find((d) => d.id === dcId);
    if (!dc) return;
    const ger = state.gerencias.find((g) => g.id === dc.gerenciaId);
    const recipients = getRealGerenteRecipients(state.users, dc.gerenciaId, {
      email: ger?.managerEmail,
      name: ger?.managerName,
    });
    if (recipients.length === 0) {
      showToast(
        `No se encontró un Gerente de Área registrado para ${dc.gerenciaName}. Asígnelo en Usuarios y Accesos.`
      );
      return;
    }
    for (const r of recipients) {
      handleGrantAccess({
        type: stage,
        targetUid: r.uid ?? null,
        targetEmail: r.email,
        targetName: r.name,
        targetRole: ROLES.GERENTE_AREA,
        gerenciaId: dc.gerenciaId,
        dcId: dc.id,
        dcTitle: dc.title,
        gerenciaName: dc.gerenciaName,
        durationHours: 72,
        reason:
          stage === 'gerente_dc_edit'
            ? 'Paso A: Edición técnica de contenido de DC para revisión de Gestión Humana.'
            : 'Paso B: Gestión Humana validó los cambios; habilitado para firma en "Revisado y Aprobado por".',
      });
    }
  };

  const handleEnableSignatureForEmployee = (
    emp: Employee,
    dcId: string | null,
    posTitle: string,
    gerName: string
  ) => {
    const resolvedDc =
      state?.jobDescriptions.find((d) => d.id === dcId || d.positionId === emp.positionId) ?? null;
    const matchedCollab = state?.users.find(
      (u) =>
        u.role === ROLES.COLABORADOR &&
        u.active !== false &&
        (u.employeeId === emp.id || u.email.trim().toLowerCase() === emp.email.trim().toLowerCase())
    );
    handleGrantAccess({
      type: 'colaborador_dc_sign',
      targetUid: matchedCollab?.uid ?? null,
      targetEmail: matchedCollab?.email ?? emp.email,
      targetName: matchedCollab?.displayName ?? emp.fullName,
      targetRole: ROLES.COLABORADOR,
      employeeId: emp.id,
      gerenciaId: resolvedDc?.gerenciaId ?? emp.gerenciaId,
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
    const nextGrants = state.temporaryAccess.map((x) =>
      x.id === grantId ? { ...x, active: false } : x
    );
    if (g) {
      const entityId = g.type === 'gerente_org_sign' ? (g.gerenciaId || g.dcId) : g.dcId;
      if (entityId) syncGrantWindowToEntity(nextGrants, g.type, entityId);
    }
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
    const nextGrants = state.temporaryAccess.map((x) =>
      x.id === grantId ? { ...x, expiresAt: newExp, active: true } : x
    );
    const entityId = g.type === 'gerente_org_sign' ? (g.gerenciaId || g.dcId) : g.dcId;
    if (entityId) syncGrantWindowToEntity(nextGrants, g.type, entityId);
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
    if (!user || !state) return;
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

    const adminAlerts = dispatchBidirectionalAlerts({
      recipients: getRealAdminRecipients(state.users, user.email),
      category: 'auditoria',
      title: start ? `Auditoría iniciada por ${user.displayName}` : `Auditoría finalizada por ${user.displayName}`,
      body: start
        ? `La documentación del SGI está siendo auditada actualmente.${scopeNote ? ` Alcance: ${scopeNote}` : ''}`
        : `${user.displayName} concluyó la sesión de revisión documental.`,
      route: 'auditoria',
      actionLabel: 'Abrir módulo de Auditoría',
    });

    updateState((prev) => ({
      ...prev,
      activeAudit: nextSession,
      notifications: [...adminAlerts.notifications, ...prev.notifications],
      messages: [...prev.messages, ...adminAlerts.messages],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(start ? 'Auditoría activada. Administración fue notificada en tiempo real.' : 'Sesión de auditoría finalizada.');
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

    const adminAlerts = dispatchBidirectionalAlerts({
      recipients: getRealAdminRecipients(state.users, user.email),
      category: 'auditoria',
      title: `Nuevo Informe de Auditoría: ${report.code}`,
      body: `${user.displayName} remitió "${report.title}" · Estatus: ${report.status}.`,
      route: 'auditoria',
      targetId: report.id,
      actionLabel: 'Ver Informe de Auditoría',
    });

    updateState((prev) => ({
      ...prev,
      auditReports: [report, ...prev.auditReports],
      notifications: [...adminAlerts.notifications, ...prev.notifications],
      messages: [...prev.messages, ...adminAlerts.messages],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`Informe ${report.code} enviado y notificado en tiempo real a Administración.`);
  };

  // --- MÓDULO #4: Mensajería Interna y Notificaciones ---
  const handleSendMessage = (payload: {
    recipientUid?: string;
    recipientEmail: string;
    recipientName: string;
    recipientRole?: RoleId;
    subject?: string;
    body: string;
  }) => {
    if (!user || !state) return;
    const cleanRecipientEmail = payload.recipientEmail.trim().toLowerCase();
    const matchedRecipient =
      (payload.recipientUid ? state.users.find((u) => u.uid === payload.recipientUid) : undefined) ??
      state.users.find((u) => u.email.trim().toLowerCase() === cleanRecipientEmail);
    const resolvedUid = matchedRecipient?.uid ?? payload.recipientUid;
    const myEmail = user.email.trim().toLowerCase();
    const threadId = buildThreadId(myEmail, cleanRecipientEmail);
    const msg: InternalMessage = {
      id: `msg-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
      threadId,
      senderUid: user.uid,
      senderName: user.displayName,
      senderEmail: myEmail,
      senderRole: user.role,
      recipientUid: resolvedUid,
      recipientEmail: cleanRecipientEmail,
      recipientName: matchedRecipient?.displayName ?? payload.recipientName,
      recipientRole: matchedRecipient?.role ?? payload.recipientRole,
      subject: payload.subject,
      body: payload.body,
      createdAt: new Date().toISOString(),
      read: false,
    };
    void persistDocument('messages', msg.id, msg);

    const recipientNotif = createInternalNotification({
      recipientUid: resolvedUid,
      recipientEmail: cleanRecipientEmail,
      recipientRole: matchedRecipient?.role ?? payload.recipientRole,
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
    showToast(`Mensaje enviado a ${matchedRecipient?.displayName ?? payload.recipientName}.`);
  };

  const handleMarkThreadRead = (threadId: string) => {
    if (!user || !state) return;
    const myEmail = user.email.trim().toLowerCase();
    const isForMe = (m: InternalMessage) =>
      m.recipientUid === user.uid || m.recipientEmail.trim().toLowerCase() === myEmail;
    const toUpdate = state.messages.filter((m) => m.threadId === threadId && isForMe(m) && !m.read);
    if (toUpdate.length === 0) return;
    for (const m of toUpdate) void updateFirestoreDoc('messages', m.id, { read: true });
    updateState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.threadId === threadId && isForMe(m) ? { ...m, read: true } : m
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

  const isNotificationForCurrentUser = (n: InternalNotification, currentUser: UserProfile) => {
    const myEmail = currentUser.email.trim().toLowerCase();
    if (n.recipientUid && n.recipientUid === currentUser.uid) return true;
    if (n.recipientEmail.trim().toLowerCase() === myEmail) return true;
    if (
      n.recipientRole === currentUser.role &&
      !n.recipientUid &&
      n.recipientEmail.trim().toLowerCase().startsWith('role:')
    ) {
      return true;
    }
    return false;
  };

  const handleMarkAllNotificationsRead = () => {
    if (!user || !state) return;
    const mine = state.notifications.filter((n) => !n.read && isNotificationForCurrentUser(n, user));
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
    const myEmail = user.email.trim().toLowerCase();
    const persistedForMe: AppNotification[] = state.notifications
      .filter((n) => isNotificationForCurrentUser(n, user))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 25)
      .map((n) => ({
        id: n.id,
        persistedId: n.id,
        title: n.title,
        description: n.body,
        route: n.route,
        dcId: n.route === 'descripciones' ? n.targetId : undefined,
        targetId: n.targetId,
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
      state.temporaryAccess
        .filter(
          (g) =>
            (g.targetUid === user.uid || g.targetEmail.trim().toLowerCase() === myEmail) &&
            isGrantActive(g)
        )
        .forEach((g) => {
          if (g.type === 'gerente_org_sign') {
            live.push({
              id: `notif-grant-${g.id}`,
              title: `Permiso 1 · Firma de Organigrama: ${g.dcTitle}`,
              description: 'Revise la estructura de su gerencia y añada su firma digital de validación.',
              route: 'organigrama',
              targetId: g.gerenciaId ?? g.dcId,
              read: false,
            });
          } else if (g.type === 'gerente_dc_sign') {
            live.push({
              id: `notif-grant-${g.id}`,
              title: `Paso B · Firma de Aprobación DC: ${g.dcTitle}`,
              description: 'Gestión Humana validó los cambios. Haga clic para firmar en "Revisado y Aprobado por".',
              route: 'descripciones',
              dcId: g.dcId,
              targetId: g.dcId,
              read: false,
            });
          } else {
            live.push({
              id: `notif-grant-${g.id}`,
              title: `Paso A · Edición de DC habilitada: ${g.dcTitle}`,
              description: 'Edite el contenido y envíelo a Gestión Humana para revisión.',
              route: 'descripciones',
              dcId: g.dcId,
              targetId: g.dcId,
              read: false,
            });
          }
        });
    } else if (user.role === ROLES.COLABORADOR) {
      state.temporaryAccess
        .filter(
          (g) =>
            (g.targetUid === user.uid || g.targetEmail.trim().toLowerCase() === myEmail) &&
            isGrantActive(g)
        )
        .forEach((g) => {
          live.push({
            id: `notif-col-grant-${g.id}`,
            title: `Firma pendiente: ${g.dcTitle}`,
            description: 'Abra su Descripción de Cargo para registrar su firma digital.',
            route: 'mi-dc',
            targetId: g.dcId,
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

  // Feed en tiempo real de firmas, validaciones y acciones de otros roles para el Panel Principal
  const recentAdminActivity = useMemo<InternalNotification[]>(() => {
    if (!state || !user) return [];
    const myEmail = user.email.trim().toLowerCase();
    return state.notifications
      .filter(
        (n) =>
          isNotificationForCurrentUser(n, user) &&
          n.senderUid !== user.uid &&
          n.senderEmail.trim().toLowerCase() !== myEmail &&
          n.category !== 'mensaje'
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 12);
  }, [state, user]);

  // Alerta emergente en tiempo real cuando llega una nueva notificación de otro rol vía Firestore onSnapshot
  useEffect(() => {
    if (!state || !user || !snapshotsReady) return;
    const myEmail = user.email.trim().toLowerCase();
    const mine = state.notifications
      .filter((n) => isNotificationForCurrentUser(n, user))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    if (!notifBaselineReadyRef.current) {
      mine.forEach((n) => seenNotifIdsRef.current.add(n.id));
      notifBaselineReadyRef.current = true;
      return;
    }

    const incoming = mine.find(
      (n) =>
        !seenNotifIdsRef.current.has(n.id) &&
        !n.read &&
        n.senderUid !== user.uid &&
        n.senderEmail.trim().toLowerCase() !== myEmail
    );

    mine.forEach((n) => seenNotifIdsRef.current.add(n.id));

    if (incoming) {
      setLiveAlert(incoming);
      if (liveAlertTimerRef.current) clearTimeout(liveAlertTimerRef.current);
      liveAlertTimerRef.current = setTimeout(() => {
        setLiveAlert((prev) => (prev?.id === incoming.id ? null : prev));
      }, 14_000);
    }
  }, [state?.notifications, user, snapshotsReady]);

  const handleSaveSmartObjective = (obj: SmartObjective, isNew: boolean) => {
    const auditEntry = logAudit(
      isNew ? 'OBJETIVO_SMART_CREADO' : 'OBJETIVO_SMART_ACTUALIZADO',
      'Objetivos SMART',
      obj.positionCode,
      `${obj.createdBy} ${isNew ? 'formuló' : 'actualizó'} el objetivo SMART "${obj.title}" para ${obj.positionTitle}.`
    );
    const adminAlerts =
      user && state && user.role !== ROLES.ADMIN_PLANIFICACION
        ? dispatchBidirectionalAlerts({
            recipients: getRealAdminRecipients(state.users, user.email),
            category: 'sistema',
            title: `Objetivo SMART ${isNew ? 'creado' : 'actualizado'} por ${ROLE_META[user.role].shortLabel}`,
            body: `${user.displayName} ${isNew ? 'registró' : 'actualizó'} el objetivo "${obj.title}" para ${obj.positionTitle} (${obj.gerenciaName}).`,
            route: 'objetivos-smart',
            targetId: obj.id,
            actionLabel: 'Consultar Objetivos SMART',
          })
        : { notifications: [], messages: [] };
    updateState((prev) => {
      void persistDocument('smartObjectives', obj.id, obj);
      const exists = prev.smartObjectives.some((o) => o.id === obj.id);
      return {
        ...prev,
        smartObjectives: exists
          ? prev.smartObjectives.map((o) => (o.id === obj.id ? obj : o))
          : [obj, ...prev.smartObjectives],
        notifications: [...adminAlerts.notifications, ...prev.notifications],
        messages: [...prev.messages, ...adminAlerts.messages],
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast(
      isNew
        ? `Objetivo SMART guardado para ${obj.positionTitle} y notificado en tiempo real.`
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
    const adminAlerts =
      user && user.role !== ROLES.ADMIN_PLANIFICACION
        ? dispatchBidirectionalAlerts({
            recipients: getRealAdminRecipients(state.users, user.email),
            category: 'sistema',
            title: `Objetivo SMART eliminado por ${ROLE_META[user.role].shortLabel}`,
            body: `${user.displayName} eliminó el objetivo "${target?.title ?? objectiveId}" de ${target?.positionTitle ?? ''}.`,
            route: 'objetivos-smart',
            actionLabel: 'Consultar Objetivos SMART',
          })
        : { notifications: [], messages: [] };
    void deleteFirestoreDoc('smartObjectives', objectiveId);
    updateState((prev) => ({
      ...prev,
      smartObjectives: prev.smartObjectives.filter((o) => o.id !== objectiveId),
      notifications: [...adminAlerts.notifications, ...prev.notifications],
      messages: [...prev.messages, ...adminAlerts.messages],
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
    const adminAlerts =
      user && user.role !== ROLES.ADMIN_PLANIFICACION
        ? dispatchBidirectionalAlerts({
            recipients: getRealAdminRecipients(state.users, user.email),
            category: 'sistema',
            title: `Objetivo SMART evaluado (${evaluation.overallScore}/100 · ${evaluation.qualityTier})`,
            body: `${user.displayName} evaluó el objetivo "${target?.title ?? ''}" de ${target?.positionTitle ?? ''} (${target?.gerenciaName ?? ''}).`,
            route: 'objetivos-smart',
            targetId: objectiveId,
            actionLabel: 'Consultar evaluación SMART',
          })
        : { notifications: [], messages: [] };
    updateState((prev) => {
      const nextList = prev.smartObjectives.map((o) =>
        o.id === objectiveId ? { ...o, evaluation } : o
      );
      const updated = nextList.find((o) => o.id === objectiveId);
      if (updated) void updateFirestoreDoc('smartObjectives', objectiveId, { evaluation });
      return {
        ...prev,
        smartObjectives: nextList,
        notifications: [...adminAlerts.notifications, ...prev.notifications],
        messages: [...prev.messages, ...adminAlerts.messages],
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast(`Objetivo evaluado con IA: ${evaluation.overallScore}/100 (${evaluation.qualityTier}).`);
  };

  const navBadges = useMemo<Partial<Record<ModuleRoute, number>>>(() => {
    if (!state || !user) return {};
    const kpis = computeKpis(state);
    const pendingSmart = state.smartObjectives.filter((o) => !o.evaluation).length;
    const myEmail = user.email.trim().toLowerCase();
    const unreadMsgs = state.messages.filter(
      (m) =>
        (m.recipientUid === user.uid || m.recipientEmail.trim().toLowerCase() === myEmail) &&
        !m.read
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
        gerenciaName={
          user.gerenciaId
            ? (() => {
                const g = state.gerencias.find((x) => x.id === user.gerenciaId);
                return g ? `${g.sigla} · ${g.name}` : null;
              })()
            : null
        }
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
        notifications={notifications}
        unreadNotificationCount={unreadNotificationCount}
        onNotificationClick={(n) => {
          if (n.persistedId) handleMarkNotificationRead(n.persistedId);
          handleOpenActionLink(n.route, n.dcId ?? n.targetId);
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
                          handleOpenActionLink('organigrama', g.id);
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
                          else handleOpenActionLink('organigrama', pos.gerenciaId);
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
                          handleOpenActionLink('organigrama', emp.gerenciaId);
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
            recentActivity={recentAdminActivity}
            onNavigate={handleNavigate}
            onOpenDC={handleOpenDC}
            onOpenActionLink={(route, targetId, notifId) => {
              if (notifId) handleMarkNotificationRead(notifId);
              handleOpenActionLink(route, targetId);
            }}
            onCreateDCForPosition={handleCreateDCForPosition}
          />
        )}

        {activeRoute === 'mensajeria' && (
          <MessagingModule
            user={user}
            state={state}
            initialThreadId={selectedThreadToOpen}
            onClearInitialThread={() => setSelectedThreadToOpen(null)}
            onOpenActionLink={handleOpenActionLink}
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
            initialGerenciaId={selectedGerenciaToOpen}
            onClearInitialGerencia={() => setSelectedGerenciaToOpen(null)}
            onOpenDC={handleOpenDC}
            onCreateDCForPosition={handleCreateDCForPosition}
            onValidateOrgChart={handleValidateOrgChart}
            onPublishOrgChartVersion={handlePublishOrgChartVersion}
            onRequestOrgChartValidation={handleRequestOrgChartValidation}
            onAddPosition={handleAddPosition}
            onDeletePosition={handleDeletePosition}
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
            onDeleteDC={handleDeleteDC}
            onQuickGrantManagerDCStage={handleQuickGrantManagerDCStage}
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

      {/* Alerta emergente en tiempo real al recibir firmas, validaciones o mensajes de otros roles */}
      {liveAlert && (
        <div
          className="no-print ls-toast-in fixed top-20 right-4 z-85 w-[370px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-blue-200/90 bg-white shadow-2xl sm:right-6"
          role="alert"
          aria-live="assertive"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-[#F8FAFD] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/12 text-[#047857]">
                <BellRing size={13} />
              </span>
              <span className="text-[11.5px] font-bold uppercase tracking-wide text-[#1E3A8A]">
                Actualización en tiempo real
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLiveAlert(null)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              aria-label="Cerrar aviso"
            >
              <X size={14} />
            </button>
          </div>
          <div className="px-4 py-3">
            <div className="text-[13.5px] font-bold text-slate-900">{liveAlert.title}</div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{liveAlert.body}</p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-500">
                Por: {liveAlert.senderName}
              </span>
              <button
                type="button"
                onClick={() => {
                  handleMarkNotificationRead(liveAlert.id);
                  handleOpenActionLink(liveAlert.route, liveAlert.targetId);
                  setLiveAlert(null);
                }}
                className="ls-btn inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 text-xs font-semibold text-white transition hover:bg-[#172554]"
              >
                Consultar ahora <ArrowRight size={12} />
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && !liveAlert && (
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
