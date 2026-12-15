import React, { useMemo, useState } from 'react';
import {
  KeyRound,
  Plus,
  Clock,
  XCircle,
  RefreshCw,
  Copy,
  Check,
  Users,
  UserPlus,
  Mail,
  ShieldAlert,
  CheckCircle2,
  Edit3,
  Search,
  X,
  Eye,
  EyeOff,
  Building2,
  Calendar,
  RotateCcw,
  Download,
  ExternalLink,
  Send,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import {
  ROLES,
  ROLE_META,
  isGrantActive,
  isUserAccessExpired,
  formatRemainingTime,
} from '../utils/rbac';
import {
  buildCorporateEmailTemplate,
  copyRichEmailToClipboard,
  downloadCorporateEmailHtml,
  isBrandedAutoEmailConfigured,
  type CorporateEmailInput,
  type CorporateEmailKind,
} from '../services/emailTemplateService';
import type {
  AppState,
  Employee,
  NewUserAccountInput,
  RoleId,
  TempAccessType,
  TemporaryAccessGrant,
  UserProfile,
} from '../types/hr';

export interface NewTempAccessInput {
  type: TempAccessType;
  targetUid?: string | null;
  targetEmail: string;
  targetName: string;
  targetRole: RoleId;
  employeeId?: string | null;
  gerenciaId?: string | null;
  dcId: string;
  dcTitle: string;
  gerenciaName: string;
  durationHours: number;
  reason: string;
}

interface TempAccessModuleProps {
  currentUser: UserProfile;
  state: AppState;
  onCreateUser: (input: NewUserAccountInput) => Promise<void>;
  onUpdateUser: (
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
  ) => Promise<void>;
  onSendUserResetEmail: (email: string) => Promise<void>;
  onResetBlankDatabase?: () => Promise<void>;
  onGrantAccess: (input: NewTempAccessInput) => void;
  onRevokeAccess: (grantId: string) => void;
  onExtendAccess: (grantId: string, extraHours: number) => void;
  onToast?: (msg: string) => void;
}

function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = 'LS!';
  for (let i = 0; i < 9; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function addDaysIsoDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function endOfDayIso(dateStr: string): string {
  return `${dateStr}T23:59:59.000Z`;
}

const ROLE_OPTIONS: RoleId[] = [
  ROLES.ADMIN_PLANIFICACION,
  ROLES.ADMIN_CAPTACION,
  ROLES.GERENTE_AREA,
  ROLES.COLABORADOR,
  ROLES.AUDITOR_SGC,
];

export default function TempAccessModule({
  currentUser,
  state,
  onCreateUser,
  onUpdateUser,
  onSendUserResetEmail,
  onResetBlankDatabase,
  onGrantAccess,
  onRevokeAccess,
  onExtendAccess,
  onToast,
}: TempAccessModuleProps) {
  const [activeTab, setActiveTab] = useState<'usuarios' | 'temporales'>('usuarios');

  // --- Filtros Directorio de Usuarios ---
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  // --- Modal Registrar Nuevo Usuario (Interno vs Externo) ---
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [userType, setUserType] = useState<'interno' | 'externo'>('interno');
  const [payrollQuery, setPayrollQuery] = useState('');
  const [payrollDropdownOpen, setPayrollDropdownOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<RoleId>(ROLES.GERENTE_AREA);
  const [newTitle, setNewTitle] = useState('');
  const [newGerenciaId, setNewGerenciaId] = useState<string>('');
  const [newEmployeeId, setNewEmployeeId] = useState<string>('');
  const [newPositionId, setNewPositionId] = useState<string>('');
  const [newSede, setNewSede] = useState('PLANTA BOLEITA · Caracas');
  const [externalOrg, setExternalOrg] = useState('');
  const [accessExpiryDate, setAccessExpiryDate] = useState<string>(() => addDaysIsoDate(15));
  const [newPassword, setNewPassword] = useState(() => generateTempPassword());
  const [showPassword, setShowPassword] = useState(false);
  const [sendResetOnCreate, setSendResetOnCreate] = useState(true);
  const [creatingUser, setCreatingUser] = useState(false);
  const [createError, setCreateError] = useState('');

  // --- Edición en línea ---
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<RoleId>(ROLES.GERENTE_AREA);
  const [editGerenciaId, setEditGerenciaId] = useState<string>('');
  const [editTitle, setEditTitle] = useState<string>('');
  const [editExpiryDate, setEditExpiryDate] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [resettingDb, setResettingDb] = useState(false);

  // --- Vista previa y envío de correo corporativo estructurado (La Santé · Serif) ---
  const [emailPreviewInput, setEmailPreviewInput] = useState<CorporateEmailInput | null>(null);
  const [emailCopied, setEmailCopied] = useState(false);

  // --- Tab 2: Ventanas de Acceso Temporal por Etapas ---
  const [grantType, setGrantType] = useState<TempAccessType>('gerente_org_sign');
  const [selectedTargetEmail, setSelectedTargetEmail] = useState('');
  const [selectedGerenciaForGrant, setSelectedGerenciaForGrant] = useState(state.gerencias[0]?.id ?? '');
  const [selectedDcId, setSelectedDcId] = useState(state.jobDescriptions[0]?.id ?? '');
  const [selectedDcIds, setSelectedDcIds] = useState<string[]>([]);
  const [durationHours, setDurationHours] = useState(48);
  const [reason, setReason] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [grantSearch, setGrantSearch] = useState('');
  const [grantStatusFilter, setGrantStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const requiresExpiry = newRole === ROLES.AUDITOR_SGC || userType === 'externo';
  const maxExternalDate = addDaysIsoDate(31);
  const todayDate = new Date().toISOString().slice(0, 10);

  const payrollMatches = useMemo(() => {
    const q = payrollQuery.trim().toLowerCase();
    return state.employees.filter((emp) => {
      if (!q) return true;
      const pos = state.positions.find((p) => p.id === emp.positionId);
      const ger = state.gerencias.find((g) => g.id === emp.gerenciaId);
      return (
        emp.fullName.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.ci.toLowerCase().includes(q) ||
        (pos?.title ?? emp.positionTitle ?? '').toLowerCase().includes(q) ||
        (ger?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [state.employees, state.positions, state.gerencias, payrollQuery]);

  const inferRoleForEmployee = (posTitle: string, posLevel?: string): RoleId => {
    const lowerTitle = posTitle.toLowerCase();
    if (posLevel === 'Grupo gerencial' || posLevel === 'Comité ejecutivo') {
      return ROLES.GERENTE_AREA;
    }
    if (lowerTitle.includes('captaci') || lowerTitle.includes('reclut') || lowerTitle.includes('selecci')) {
      return ROLES.ADMIN_CAPTACION;
    }
    return ROLES.COLABORADOR;
  };

  const selectPayrollEmployee = (emp: Employee) => {
    const pos = state.positions.find((p) => p.id === emp.positionId);
    const title = pos?.title ?? emp.positionTitle ?? '';
    setNewEmployeeId(emp.id);
    setNewPositionId(emp.positionId);
    setNewName(emp.fullName);
    setNewEmail(emp.email);
    setNewTitle(title);
    setNewGerenciaId(emp.gerenciaId);
    setNewSede(emp.sede || emp.localidad || 'PLANTA BOLEITA · Caracas');
    setPayrollQuery(emp.fullName);
    setPayrollDropdownOpen(false);
    setNewRole(inferRoleForEmployee(title, pos?.level));
  };

  const resetCreateForm = () => {
    setUserType('interno');
    setPayrollQuery('');
    setPayrollDropdownOpen(state.employees.length > 0);
    setNewName('');
    setNewEmail('');
    setNewRole(ROLES.GERENTE_AREA);
    setNewTitle('');
    setNewGerenciaId(state.gerencias[0]?.id ?? '');
    setNewEmployeeId('');
    setNewPositionId('');
    setNewSede('PLANTA BOLEITA · Caracas');
    setExternalOrg('');
    setAccessExpiryDate(addDaysIsoDate(30));
    setNewPassword(generateTempPassword());
    setCreateError('');
  };

  const openCreateModal = () => {
    resetCreateForm();
    setCreateModalOpen(true);
  };

  const openCreateModalForEmployee = (emp: Employee) => {
    resetCreateForm();
    selectPayrollEmployee(emp);
    setCreateModalOpen(true);
  };

  const handleUserTypeSwitch = (nextType: 'interno' | 'externo') => {
    setUserType(nextType);
    setCreateError('');
    setNewName('');
    setNewEmail('');
    setNewTitle('');
    setNewEmployeeId('');
    setNewPositionId('');
    setPayrollQuery('');
    if (nextType === 'externo') {
      setPayrollDropdownOpen(false);
      setNewRole(ROLES.AUDITOR_SGC);
      setNewGerenciaId('');
      setAccessExpiryDate(addDaysIsoDate(30));
    } else {
      setExternalOrg('');
      setNewRole(ROLES.GERENTE_AREA);
      setPayrollDropdownOpen(state.employees.length > 0);
    }
  };

  const employeeHasAccount = (emp: Employee) =>
    state.users.some(
      (u) =>
        (u.employeeId && u.employeeId === emp.id) ||
        u.email.toLowerCase() === emp.email.toLowerCase() ||
        u.displayName.trim().toLowerCase() === emp.fullName.trim().toLowerCase()
    );

  const userStats = useMemo(() => {
    const total = state.users.length;
    const active = state.users.filter(
      (u) => u.active !== false && !isUserAccessExpired(u.accessExpiresAt)
    ).length;
    const suspendedOrExpired = total - active;
    const auditors = state.users.filter((u) => u.role === ROLES.AUDITOR_SGC).length;
    return { total, active, suspendedOrExpired, auditors };
  }, [state.users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return state.users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      const isEnabled = u.active !== false && !isUserAccessExpired(u.accessExpiresAt);
      if (statusFilter === 'active' && !isEnabled) return false;
      if (statusFilter === 'suspended' && isEnabled) return false;
      if (!q) return true;
      const gerName = state.gerencias.find((g) => g.id === u.gerenciaId)?.name ?? '';
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.title.toLowerCase().includes(q) ||
        (u.externalOrganization ?? '').toLowerCase().includes(q) ||
        gerName.toLowerCase().includes(q)
      );
    });
  }, [state.users, state.gerencias, userSearch, roleFilter, statusFilter]);

  const hasUserFilters = Boolean(userSearch.trim() || roleFilter !== 'all' || statusFilter !== 'all');

  const filteredGrants = useMemo(() => {
    const q = grantSearch.trim().toLowerCase();
    return state.temporaryAccess.filter((g) => {
      const active = isGrantActive(g);
      if (grantStatusFilter === 'active' && !active) return false;
      if (grantStatusFilter === 'inactive' && active) return false;
      if (!q) return true;
      return (
        g.targetName.toLowerCase().includes(q) ||
        g.targetEmail.toLowerCase().includes(q) ||
        g.dcTitle.toLowerCase().includes(q) ||
        g.accessToken.toLowerCase().includes(q)
      );
    });
  }, [state.temporaryAccess, grantSearch, grantStatusFilter]);

  const managerTargets = useMemo(() => {
    const map = new Map<
      string,
      { uid?: string; email: string; name: string; label: string; gerenciaId: string; gerenciaName: string }
    >();
    for (const u of state.users) {
      if (u.role === ROLES.GERENTE_AREA && u.active !== false) {
        const ger = state.gerencias.find((g) => g.id === u.gerenciaId);
        map.set(u.email.toLowerCase(), {
          uid: u.uid,
          email: u.email.toLowerCase(),
          name: u.displayName,
          label: `${u.displayName} (${ger?.name ?? u.title}) · ${u.email}`,
          gerenciaId: u.gerenciaId ?? ger?.id ?? '',
          gerenciaName: ger?.name ?? 'Gerencia',
        });
      }
    }
    for (const g of state.gerencias) {
      const key = g.managerEmail.toLowerCase();
      if (!key) continue;
      // Solo agregar correo de nómina si aún no existe un Gerente real registrado para esa gerencia
      const hasRegisteredGerenteForArea = state.users.some(
        (u) => u.role === ROLES.GERENTE_AREA && u.active !== false && u.gerenciaId === g.id
      );
      if (!map.has(key) && !hasRegisteredGerenteForArea) {
        map.set(key, {
          email: key,
          name: g.managerName,
          label: `${g.managerName} (${g.name}) — sin cuenta registrada`,
          gerenciaId: g.id,
          gerenciaName: g.name,
        });
      }
    }
    return Array.from(map.values());
  }, [state.users, state.gerencias]);

  const employeeTargets = useMemo(() => {
    const map = new Map<
      string,
      {
        uid?: string;
        employeeId: string;
        email: string;
        name: string;
        dcId: string;
        label: string;
        gerenciaName: string;
      }
    >();
    for (const u of state.users) {
      if (u.role === ROLES.COLABORADOR && u.active !== false) {
        const emp = state.employees.find(
          (e) => e.id === u.employeeId || e.email.toLowerCase() === u.email.toLowerCase()
        );
        const pos = state.positions.find((p) => p.id === (u.positionId ?? emp?.positionId));
        const ger = state.gerencias.find((g) => g.id === (u.gerenciaId ?? emp?.gerenciaId));
        map.set(u.email.toLowerCase(), {
          uid: u.uid,
          employeeId: u.employeeId ?? emp?.id ?? u.uid,
          email: u.email.toLowerCase(),
          name: u.displayName,
          dcId: pos?.dcId ?? '',
          label: `${u.displayName} · ${pos?.title ?? u.title} (${u.email})`,
          gerenciaName: ger?.name ?? '',
        });
      }
    }
    for (const e of state.employees) {
      const key = e.email.toLowerCase();
      if (!key || map.has(key)) continue;
      const pos = state.positions.find((p) => p.id === e.positionId);
      const ger = state.gerencias.find((g) => g.id === e.gerenciaId);
      map.set(key, {
        employeeId: e.id,
        email: key,
        name: e.fullName,
        dcId: pos?.dcId ?? '',
        label: `${e.fullName} · ${pos?.title ?? 'Sin cargo'} (${e.dcSigned ? 'Firmada' : 'Sin firmar'})`,
        gerenciaName: ger?.name ?? '',
      });
    }
    return Array.from(map.values());
  }, [state.users, state.employees, state.positions, state.gerencias]);

  const handleSubmitNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    if (!newName.trim() || !newEmail.trim() || newPassword.length < 8) {
      setCreateError('Complete nombre, correo y una contraseña inicial de al menos 8 caracteres.');
      return;
    }
    if (userType === 'externo' && !externalOrg.trim()) {
      setCreateError('Indique la empresa o entidad externa del usuario.');
      return;
    }
    if (requiresExpiry && !accessExpiryDate) {
      setCreateError('Defina la fecha límite de vigencia de acceso (obligatoria para Auditores y Externos).');
      return;
    }
    const needsGerencia = newRole === ROLES.GERENTE_AREA || newRole === ROLES.COLABORADOR;
    const assignedGerencia = needsGerencia
      ? state.gerencias.find((g) => g.id === newGerenciaId)?.name
      : undefined;
    const resolvedTitle =
      newTitle.trim() || (userType === 'externo' ? 'Auditor Externo SGC' : ROLE_META[newRole].shortLabel);
    const resolvedExpiry = requiresExpiry && accessExpiryDate ? endOfDayIso(accessExpiryDate) : null;
    const cleanEmail = newEmail.trim().toLowerCase();

    setCreatingUser(true);
    try {
      await onCreateUser({
        displayName: newName.trim(),
        email: cleanEmail,
        password: newPassword,
        role: newRole,
        title: resolvedTitle,
        gerenciaId: needsGerencia ? (newGerenciaId || null) : null,
        employeeId: userType === 'interno' ? (newEmployeeId || undefined) : undefined,
        positionId: userType === 'interno' ? (newPositionId || undefined) : undefined,
        sede: newSede.trim() || 'PLANTA BOLEITA · Caracas',
        userType,
        externalOrganization: userType === 'externo' ? externalOrg.trim() : undefined,
        accessExpiresAt: resolvedExpiry,
        sendResetEmail: sendResetOnCreate,
      });
      setCreateModalOpen(false);
      setEmailCopied(false);
      setEmailPreviewInput({
        kind: 'new_user',
        recipientName: newName.trim(),
        recipientEmail: cleanEmail,
        roleLabel: ROLE_META[newRole].shortLabel,
        title: resolvedTitle,
        gerenciaName: assignedGerencia,
        temporaryPassword: newPassword,
        accessExpiresAt: resolvedExpiry,
      });
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'No fue posible registrar el usuario.');
    } finally {
      setCreatingUser(false);
    }
  };

  const openCorporateEmailForUser = (u: UserProfile, kind: CorporateEmailKind) => {
    const ger = state.gerencias.find((g) => g.id === u.gerenciaId);
    setEmailCopied(false);
    setEmailPreviewInput({
      kind,
      recipientName: u.displayName,
      recipientEmail: u.email,
      roleLabel: ROLE_META[u.role]?.shortLabel ?? u.role,
      title: u.title,
      gerenciaName: ger?.name,
      accessExpiresAt: u.accessExpiresAt,
    });
  };

  const startEditingUser = (u: UserProfile) => {
    setEditingUid(u.uid);
    setEditRole(u.role);
    setEditGerenciaId(u.gerenciaId ?? '');
    setEditTitle(u.title);
    setEditExpiryDate(u.accessExpiresAt ? u.accessExpiresAt.slice(0, 10) : addDaysIsoDate(15));
  };

  const saveEditedUser = async (uid: string) => {
    setSavingEdit(true);
    try {
      const needsGerencia = editRole === ROLES.GERENTE_AREA || editRole === ROLES.COLABORADOR;
      const needsExp = editRole === ROLES.AUDITOR_SGC;
      await onUpdateUser(uid, {
        role: editRole,
        gerenciaId: needsGerencia ? (editGerenciaId || null) : null,
        title: editTitle.trim(),
        accessExpiresAt: needsExp && editExpiryDate ? endOfDayIso(editExpiryDate) : null,
      });
      setEditingUid(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleUserActive = async (u: UserProfile) => {
    if (u.uid === currentUser.uid) {
      onToast?.('No puede suspender su propia cuenta de administrador activa.');
      return;
    }
    const nextActive = u.active === false;
    await onUpdateUser(u.uid, { active: nextActive });
  };

  const handleResetBlankDb = async () => {
    if (!onResetBlankDatabase) return;
    const confirmed = window.confirm(
      'Esto dejará vacías las gerencias, cargos, nómina, DC, objetivos e informes para iniciar una demostración desde cero (su usuario Administrador se conserva intacto). ¿Desea continuar?'
    );
    if (!confirmed) return;
    setResettingDb(true);
    try {
      await onResetBlankDatabase();
    } finally {
      setResettingDb(false);
    }
  };

  const selectedManagerTarget = useMemo(
    () => managerTargets.find((m) => m.email === selectedTargetEmail) ?? null,
    [managerTargets, selectedTargetEmail]
  );

  const dcsForSelectedManager = useMemo(() => {
    const gerId = selectedManagerTarget?.gerenciaId;
    if (!gerId) return state.jobDescriptions;
    const areaDCs = state.jobDescriptions.filter((d) => d.gerenciaId === gerId);
    return areaDCs.length > 0 ? areaDCs : state.jobDescriptions;
  }, [state.jobDescriptions, selectedManagerTarget?.gerenciaId]);

  const toggleDcSelection = (dcId: string) => {
    setSelectedDcIds((prev) =>
      prev.includes(dcId) ? prev.filter((id) => id !== dcId) : [...prev, dcId]
    );
  };

  const handleCreateGrant = (e: React.FormEvent) => {
    e.preventDefault();
    if (grantType === 'gerente_org_sign') {
      const target = managerTargets.find((m) => m.email === selectedTargetEmail) ?? managerTargets[0];
      const ger =
        state.gerencias.find((g) => g.id === (selectedGerenciaForGrant || target?.gerenciaId)) ??
        state.gerencias[0];
      if (!target || !ger) {
        onToast?.('Cargue la nómina y registre un Gerente de Área antes de otorgar el permiso de organigrama.');
        return;
      }
      onGrantAccess({
        type: 'gerente_org_sign',
        targetUid: target.uid ?? null,
        targetEmail: target.email,
        targetName: target.name,
        targetRole: ROLES.GERENTE_AREA,
        gerenciaId: ger.id,
        dcId: ger.id,
        dcTitle: `Organigrama ${ger.fullCode} · ${ger.name}`,
        gerenciaName: ger.name,
        durationHours: Number(durationHours),
        reason:
          reason.trim() ||
          'Permiso 1: Revisión y firma digital de validación del Organigrama de su gerencia.',
      });
    } else if (grantType === 'gerente_dc_edit' || grantType === 'gerente_dc_sign') {
      const target = managerTargets.find((m) => m.email === selectedTargetEmail) ?? managerTargets[0];
      const chosenIds =
        selectedDcIds.length > 0
          ? selectedDcIds
          : selectedDcId
            ? [selectedDcId]
            : dcsForSelectedManager[0]
              ? [dcsForSelectedManager[0].id]
              : [];
      const chosenDCs = state.jobDescriptions.filter((d) => chosenIds.includes(d.id));
      if (!target || chosenDCs.length === 0) {
        onToast?.('Seleccione un Gerente de Área y al menos una Descripción de Cargo.');
        return;
      }
      for (const dc of chosenDCs) {
        onGrantAccess({
          type: grantType,
          targetUid: target.uid ?? null,
          targetEmail: target.email,
          targetName: target.name,
          targetRole: ROLES.GERENTE_AREA,
          gerenciaId: dc.gerenciaId,
          dcId: dc.id,
          dcTitle: dc.title,
          gerenciaName: dc.gerenciaName || target.gerenciaName,
          durationHours: Number(durationHours),
          reason:
            reason.trim() ||
            (grantType === 'gerente_dc_edit'
              ? 'Paso A: Edición de funciones, perfil e indicadores para revisión de Gestión Humana.'
              : 'Paso B: Revisión final y firma de aprobación ("Revisado y Aprobado por") tras validación de Gestión Humana.'),
        });
      }
      setSelectedDcIds([]);
    } else {
      const target = employeeTargets.find((emp) => emp.email === selectedTargetEmail) ?? employeeTargets[0];
      const dc = state.jobDescriptions.find((d) => d.id === (selectedDcId || target?.dcId));
      if (!target || !dc) {
        onToast?.('El colaborador seleccionado no tiene una Descripción de Cargo montada aún.');
        return;
      }
      onGrantAccess({
        type: 'colaborador_dc_sign',
        targetUid: target.uid ?? null,
        targetEmail: target.email,
        targetName: target.name,
        targetRole: ROLES.COLABORADOR,
        employeeId: target.employeeId,
        gerenciaId: dc.gerenciaId,
        dcId: dc.id,
        dcTitle: dc.title,
        gerenciaName: dc.gerenciaName || target.gerenciaName,
        durationHours: Number(durationHours),
        reason: reason.trim() || 'Lectura oficial y firma digital de aceptación en recuadro Ocupante.',
      });
    }
    setReason('');
  };

  const copyTokenInfo = (grant: TemporaryAccessGrant) => {
    const text = `Acceso Temporal Laboratorios La Santé\nUsuario: ${grant.targetEmail}\nDocumento: ${grant.dcTitle}\nToken: ${grant.accessToken}\nVigencia hasta: ${new Date(grant.expiresAt).toLocaleString('es-VE')}`;
    navigator.clipboard?.writeText(text);
    setCopiedId(grant.id);
    onToast?.('Datos de acceso temporal copiados al portapapeles.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const activeGrantsCount = state.temporaryAccess.filter((g) => isGrantActive(g)).length;

  return (
    <div className="flex flex-col gap-6">
      {/* Encabezado limpio */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            Usuarios, Roles y Accesos
          </h1>
          <p className="mt-0.5 text-[13.5px] text-slate-600">
            Registre usuarios internos desde la nómina o auditores externos con vigencia temporal, y controle accesos a documentos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onResetBlankDatabase && (
            <button
              type="button"
              onClick={handleResetBlankDb}
              disabled={resettingDb}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw size={14} />
              {resettingDb ? 'Reiniciando...' : 'Dejar base en blanco'}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#172554]"
          >
            <UserPlus size={15} /> Registrar nuevo usuario
          </button>
        </div>
      </div>

      {/* Pestañas segmentadas limpias */}
      <div className="inline-flex w-fit flex-wrap rounded-lg bg-slate-100 p-1" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'usuarios'}
          onClick={() => setActiveTab('usuarios')}
          className={`inline-flex h-8.5 items-center gap-2 rounded-md px-3.5 text-[13px] font-medium transition-colors ${
            activeTab === 'usuarios'
              ? 'bg-white text-[#1E3A8A] shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users size={14} />
          Directorio de usuarios
          <span className="tabular-nums rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            {userStats.total}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'temporales'}
          onClick={() => setActiveTab('temporales')}
          className={`inline-flex h-8.5 items-center gap-2 rounded-md px-3.5 text-[13px] font-medium transition-colors ${
            activeTab === 'temporales'
              ? 'bg-white text-[#1E3A8A] shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <KeyRound size={14} />
          Accesos temporales a documentos
          <span className="tabular-nums rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            {activeGrantsCount}
          </span>
        </button>
      </div>

      {activeTab === 'usuarios' ? (
        <div className="flex flex-col gap-6">
          {/* 4 métricas sobrias sin bordes gruesos */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[12.5px] font-medium text-slate-500">Cuentas registradas</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">{userStats.total}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[12.5px] font-medium text-slate-500">Accesos activos</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-[#047857]">{userStats.active}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[12.5px] font-medium text-slate-500">Auditores temporales</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">{userStats.auditors}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[12.5px] font-medium text-slate-500">Suspendidos o vencidos</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">{userStats.suspendedOrExpired}</div>
            </div>
          </div>

          {/* Tabla del directorio */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900">Directorio institucional</h2>
                <p className="text-[12.5px] text-slate-500">
                  Administre roles, vigencia temporal de auditores, contraseñas y estado de sesión.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Buscar nombre, correo..."
                    className="h-9 w-52 rounded-lg border border-slate-200 bg-[#F8FAFC] pr-3 pl-8 text-[13px] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-700"
                >
                  <option value="all">Todos los roles</option>
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_META[r].shortLabel}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'suspended')}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-700"
                >
                  <option value="all">Todos los estados</option>
                  <option value="active">Activos</option>
                  <option value="suspended">Suspendidos / Vencidos</option>
                </select>
                {hasUserFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserSearch('');
                      setRoleFilter('all');
                      setStatusFilter('all');
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <X size={13} /> Limpiar
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[12.5px] font-medium text-slate-600">
                    <th className="px-5 py-3">Usuario y origen</th>
                    <th className="px-4 py-3">Rol</th>
                    <th className="px-4 py-3">Gerencia / Vigencia</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-5 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const expired = isUserAccessExpired(u.accessExpiresAt);
                    const isActive = u.active !== false && !expired;
                    const isSelf = u.uid === currentUser.uid;
                    const isEditing = editingUid === u.uid;
                    const ger = state.gerencias.find((g) => g.id === u.gerenciaId);
                    const roleMeta = ROLE_META[u.role];
                    const statusLabel =
                      u.active === false
                        ? 'Revocado'
                        : expired
                          ? 'Período finalizado'
                          : 'Activo';

                    return (
                      <tr key={u.uid} className="transition-colors hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">{u.displayName}</span>
                            {isSelf && (
                              <span className="text-xs font-medium text-[#1D4ED8]">(Tú)</span>
                            )}
                            {u.userType === 'externo' && (
                              <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                Externo
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                          {isEditing ? (
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="mt-1.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-[#1E3A8A] focus:outline-none"
                            />
                          ) : (
                            <div className="mt-0.5 text-xs text-slate-600">
                              {u.title}
                              {u.externalOrganization ? ` · ${u.externalOrganization}` : ''}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          {isEditing ? (
                            <select
                              value={editRole}
                              onChange={(e) => setEditRole(e.target.value as RoleId)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            >
                              {ROLE_OPTIONS.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_META[r].shortLabel}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${roleMeta.badgeClass}`}>
                              {roleMeta.shortLabel}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-xs text-slate-700">
                          {isEditing && editRole === ROLES.AUDITOR_SGC ? (
                            <div className="flex flex-col gap-1">
                              <span className="text-[11px] font-medium text-slate-500">Vigencia hasta:</span>
                              <input
                                type="date"
                                value={editExpiryDate}
                                min={todayDate}
                                onChange={(e) => setEditExpiryDate(e.target.value)}
                                className="tabular-nums rounded-md border border-slate-300 px-2 py-1 text-xs"
                              />
                            </div>
                          ) : isEditing && (editRole === ROLES.GERENTE_AREA || editRole === ROLES.COLABORADOR) ? (
                            <select
                              value={editGerenciaId}
                              onChange={(e) => setEditGerenciaId(e.target.value)}
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                            >
                              <option value="">Sin gerencia</option>
                              {state.gerencias.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.sigla} · {g.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <>
                              <div className="font-medium text-slate-800">
                                {ger ? `${ger.sigla} · ${ger.name}` : 'Corporativo'}
                              </div>
                              {u.accessExpiresAt ? (
                                <div className="tabular-nums mt-0.5 text-slate-500">
                                  Hasta {new Date(u.accessExpiresAt).toLocaleDateString('es-VE')} ·{' '}
                                  {formatRemainingTime(u.accessExpiresAt)}
                                </div>
                              ) : (
                                <div className="text-slate-500">{u.sede ?? 'Caracas'}</div>
                              )}
                            </>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <StatusBadge status={statusLabel} />
                        </td>

                        <td className="px-5 py-3.5 text-right">
                          {isEditing ? (
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => void saveEditedUser(u.uid)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#047857] px-3 text-xs font-semibold text-white hover:bg-[#065F46]"
                              >
                                <Check size={13} /> Guardar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUid(null)}
                                className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => startEditingUser(u)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Edit3 size={12} /> Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void onSendUserResetEmail(u.email);
                                  openCorporateEmailForUser(u, 'password_reset');
                                }}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                title="Enviar correo de verificación de contraseña y ver plantilla La Santé"
                              >
                                <Mail size={12} /> Clave
                              </button>
                              <button
                                type="button"
                                onClick={() => openCorporateEmailForUser(u, 'new_user')}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-blue-500/8 px-2.5 text-xs font-medium text-[#1E3A8A] hover:bg-blue-500/15"
                                title="Ver o copiar correo corporativo de bienvenida con logo La Santé"
                              >
                                <Send size={12} /> Correo
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => void handleToggleUserActive(u)}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  {isActive ? (
                                    <>
                                      <XCircle size={12} className="text-[#B91C1C]" /> Suspender
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 size={12} className="text-[#047857]" /> Reactivar
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Personal cargado en nómina listo para crear cuentas con 1 clic */}
          {state.employees.length > 0 && (
            <div className="ls-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#F8FAFD] px-5 py-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-slate-900">
                    Colaboradores cargados en nómina ({state.employees.length})
                  </h2>
                  <p className="text-[12.5px] text-slate-500">
                    Seleccione cualquier persona de la nómina para crear su cuenta y asignar su rol con un clic (puede ajustar el correo a un alias si es cuenta de demostración).
                  </p>
                </div>
              </div>
              <div className="ls-light-scroll overflow-x-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-100 bg-[#F8FAFD] text-left text-[12px] font-medium text-slate-500">
                      <th className="px-5 py-2.5">Colaborador</th>
                      <th className="px-4 py-2.5">Cargo y nivel</th>
                      <th className="px-4 py-2.5">Gerencia</th>
                      <th className="px-4 py-2.5">Acceso</th>
                      <th className="px-5 py-2.5 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.employees.map((emp) => {
                      const pos = state.positions.find((p) => p.id === emp.positionId);
                      const ger = state.gerencias.find((g) => g.id === emp.gerenciaId);
                      const hasAcc = employeeHasAccount(emp);
                      return (
                        <tr key={emp.id} className="ls-row-hover">
                          <td className="px-5 py-3">
                            <div className="font-semibold text-slate-900">{emp.fullName}</div>
                            <div className="text-xs text-slate-500">{emp.email}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-800">
                              {pos?.title ?? emp.positionTitle ?? 'Cargo asignado'}
                            </div>
                            <div className="text-xs text-slate-500">{pos?.level ?? emp.nivelLLS}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {ger ? `${ger.sigla} · ${ger.name}` : emp.gerenciaDpto}
                          </td>
                          <td className="px-4 py-3">
                            {hasAcc ? (
                              <StatusBadge status="Activo" />
                            ) : (
                              <span className="inline-flex rounded-full border border-violet-200/90 bg-violet-500/10 px-2.5 py-0.5 text-[12px] font-medium text-[#6D28D9]">
                                Sin cuenta aún
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openCreateModalForEmployee(emp)}
                              className="ls-btn inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-500/8 px-3 text-xs font-semibold text-[#1E3A8A] hover:bg-blue-500/15"
                            >
                              <UserPlus size={13} />
                              {hasAcc ? 'Crear otro acceso' : 'Crear acceso'}
                            </button>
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
      ) : (
        /* TAB 2: Accesos Temporales por Etapas (Gerente y Colaborador) */
        <div className="flex flex-col gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-[15px] font-semibold text-slate-900">
              Habilitar permiso temporal por etapas (Organigrama y Descripciones de Cargo)
            </h2>
            <p className="mt-0.5 text-[12.5px] text-slate-500">
              Cada permiso envía una notificación en campana y un mensaje interno con enlace directo al documento habilitado.
            </p>

            <form onSubmit={handleCreateGrant} className="mt-4 flex flex-col gap-4">
              {/* Selector de 4 etapas diferenciadas */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4" role="tablist">
                {(
                  [
                    {
                      id: 'gerente_org_sign' as TempAccessType,
                      badge: 'Gerente · Permiso 1',
                      title: 'Validar y Firmar Organigrama',
                      desc: 'Habilita firma digital del organigrama de su área.',
                      activeCls: 'border-[#1D4ED8] bg-blue-500/[0.06] text-[#1E3A8A]',
                    },
                    {
                      id: 'gerente_dc_edit' as TempAccessType,
                      badge: 'Gerente · Permiso 2A',
                      title: 'Editar DC (sin firma)',
                      desc: 'Edita 1 o varias DC y las envía a Gestión Humana.',
                      activeCls: 'border-[#7C3AED] bg-violet-500/[0.06] text-[#6D28D9]',
                    },
                    {
                      id: 'gerente_dc_sign' as TempAccessType,
                      badge: 'Gerente · Permiso 2B',
                      title: 'Firmar Aprobación DC',
                      desc: 'Tras revisión de GH, habilita "Revisado y Aprobado por".',
                      activeCls: 'border-[#059669] bg-emerald-500/[0.06] text-[#047857]',
                    },
                    {
                      id: 'colaborador_dc_sign' as TempAccessType,
                      badge: 'Colaborador',
                      title: 'Solo Lectura y Firma DC',
                      desc: 'Acceso exclusivo a su DC sin edición ni otras áreas.',
                      activeCls: 'border-[#059669] bg-emerald-500/[0.06] text-[#047857]',
                    },
                  ] as const
                ).map((opt) => {
                  const selected = grantType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setGrantType(opt.id);
                        setSelectedTargetEmail('');
                        setSelectedDcIds([]);
                      }}
                      className={`flex flex-col rounded-xl border p-3 text-left transition ${
                        selected
                          ? `${opt.activeCls} shadow-2xs`
                          : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-white'
                      }`}
                    >
                      <span className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
                        {opt.badge}
                      </span>
                      <span className="mt-0.5 text-[13px] font-bold">{opt.title}</span>
                      <span className="mt-1 text-[11.5px] leading-snug text-slate-600">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-[1.2fr_1.2fr_180px]">
                <div>
                  <label className="text-[13px] font-medium text-slate-800">
                    {grantType === 'colaborador_dc_sign' ? 'Colaborador' : 'Gerente de Área'}
                  </label>
                  <select
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                    value={selectedTargetEmail}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedTargetEmail(val);
                      setSelectedDcIds([]);
                      if (grantType === 'colaborador_dc_sign') {
                        const found = employeeTargets.find((t) => t.email === val);
                        if (found?.dcId) setSelectedDcId(found.dcId);
                      } else {
                        const foundMgr = managerTargets.find((m) => m.email === val);
                        if (foundMgr?.gerenciaId) {
                          setSelectedGerenciaForGrant(foundMgr.gerenciaId);
                        }
                      }
                    }}
                    required
                  >
                    <option value="">Seleccione destinatario...</option>
                    {(grantType === 'colaborador_dc_sign' ? employeeTargets : managerTargets).map((t) => (
                      <option key={t.email} value={t.email}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                {grantType === 'gerente_org_sign' ? (
                  <div>
                    <label className="text-[13px] font-medium text-slate-800">Organigrama de Gerencia</label>
                    <select
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                      value={selectedGerenciaForGrant}
                      onChange={(e) => setSelectedGerenciaForGrant(e.target.value)}
                      required
                    >
                      {state.gerencias.length === 0 ? (
                        <option value="">Sin gerencias cargadas todavía</option>
                      ) : (
                        state.gerencias.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.fullCode} · {g.name} ({g.managerValidation.validated ? 'Ya firmado' : 'Pendiente'})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                ) : grantType === 'colaborador_dc_sign' ? (
                  <div>
                    <label className="text-[13px] font-medium text-slate-800">Descripción de Cargo asignada</label>
                    <select
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                      value={selectedDcId}
                      onChange={(e) => setSelectedDcId(e.target.value)}
                      required
                    >
                      {state.jobDescriptions.length === 0 ? (
                        <option value="">Sin DC creadas todavía</option>
                      ) : (
                        state.jobDescriptions.map((dc) => (
                          <option key={dc.id} value={dc.id}>
                            {dc.sgiCode} · {dc.title} ({dc.version})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[13px] font-medium text-slate-800">
                        Descripciones de Cargo ({selectedDcIds.length || 0} seleccionada{selectedDcIds.length === 1 ? '' : 's'})
                      </label>
                      {dcsForSelectedManager.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedDcIds(
                              selectedDcIds.length === dcsForSelectedManager.length
                                ? []
                                : dcsForSelectedManager.map((d) => d.id)
                            )
                          }
                          className="text-xs font-medium text-[#2563EB] hover:underline"
                        >
                          {selectedDcIds.length === dcsForSelectedManager.length ? 'Limpiar' : 'Seleccionar todas'}
                        </button>
                      )}
                    </div>
                    <div className="mt-1 max-h-36 overflow-y-auto rounded-lg border border-slate-300 bg-white p-2">
                      {dcsForSelectedManager.length === 0 ? (
                        <div className="px-2 py-2 text-xs text-slate-500">Sin DC creadas todavía</div>
                      ) : (
                        <div className="flex flex-col gap-1">
                          {dcsForSelectedManager.map((dc) => {
                            const checked = selectedDcIds.includes(dc.id);
                            return (
                              <label
                                key={dc.id}
                                className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs transition ${
                                  checked ? 'bg-blue-500/[0.08] text-[#1E3A8A]' : 'hover:bg-slate-50 text-slate-700'
                                }`}
                              >
                                <span className="flex items-center gap-2 truncate">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleDcSelection(dc.id)}
                                    className="h-3.5 w-3.5 rounded border-slate-300"
                                  />
                                  <span className="truncate font-medium">
                                    {dc.sgiCode} · {dc.title}
                                  </span>
                                </span>
                                <span className="shrink-0 text-[11px] text-slate-500">
                                  {dc.managerChangeLogs.length > 0 ? 'Editada' : dc.status}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-[13px] font-medium text-slate-800">Duración</label>
                  <select
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                  >
                    <option value={12}>12 horas</option>
                    <option value={24}>24 horas</option>
                    <option value={48}>48 horas</option>
                    <option value={72}>72 horas</option>
                    <option value={168}>7 días</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[260px] flex-1">
                  <label className="text-[13px] font-medium text-slate-800">Instrucción para el usuario</label>
                  <input
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                    placeholder={
                      grantType === 'gerente_org_sign'
                        ? 'Ej. Revise la estructura de su gerencia y estampe su firma digital de validación'
                        : grantType === 'gerente_dc_edit'
                          ? 'Ej. Actualice funciones y perfil del cargo y devuélvalo a Gestión Humana'
                          : grantType === 'gerente_dc_sign'
                            ? 'Ej. Cambios validados por GH; añada su firma de aprobación final'
                            : 'Ej. Lea su Descripción de Cargo y registre su firma de aceptación'
                    }
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#172554]"
                >
                  <Plus size={15} /> Otorgar permiso y notificar
                </button>
              </div>
            </form>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900">Ventanas de acceso registradas</h2>
                <p className="text-[12.5px] text-slate-500">{activeGrantsCount} permiso(s) activos</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={grantSearch}
                  onChange={(e) => setGrantSearch(e.target.value)}
                  placeholder="Filtrar destinatario o token..."
                  className="h-9 w-48 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 text-[13px] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                />
                <select
                  value={grantStatusFilter}
                  onChange={(e) => setGrantStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-700"
                >
                  <option value="all">Todos</option>
                  <option value="active">Activos</option>
                  <option value="inactive">Vencidos / Revocados</option>
                </select>
              </div>
            </div>

            {filteredGrants.length === 0 ? (
              <div className="p-8 text-center text-[13.5px] text-slate-500">
                No hay ventanas de acceso temporal registradas.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13.5px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[12.5px] font-medium text-slate-600">
                      <th className="px-5 py-3">Destinatario y Etapa</th>
                      <th className="px-4 py-3">Documento / Organigrama</th>
                      <th className="px-4 py-3">Token y vigencia</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-5 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredGrants.map((grant) => {
                      const active = isGrantActive(grant);
                      const statusLabel = !grant.active ? 'Revocado' : active ? 'Activo' : 'Acceso vencido';
                      const stagePill =
                        grant.type === 'gerente_org_sign'
                          ? { label: 'Permiso 1 · Firma Organigrama', cls: 'border-blue-200 bg-blue-500/10 text-[#1E3A8A]' }
                          : grant.type === 'gerente_dc_edit'
                            ? { label: 'Paso A · Edición DC (Gerente)', cls: 'border-violet-200 bg-violet-500/10 text-[#6D28D9]' }
                            : grant.type === 'gerente_dc_sign'
                              ? { label: 'Paso B · Firma DC (Gerente)', cls: 'border-emerald-200 bg-emerald-500/10 text-[#047857]' }
                              : { label: 'Lectura y Firma DC (Colaborador)', cls: 'border-emerald-200 bg-emerald-500/10 text-[#047857]' };
                      return (
                        <tr key={grant.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900">{grant.targetName}</div>
                            <div className="text-xs text-slate-500">{grant.targetEmail}</div>
                            <span className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${stagePill.cls}`}>
                              {stagePill.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-slate-800">{grant.dcTitle}</div>
                            <div className="text-xs text-slate-500">{grant.reason}</div>
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-xs">
                            <div className="font-semibold text-slate-900">{grant.accessToken}</div>
                            <div className="text-slate-500">
                              Expira: {new Date(grant.expiresAt).toLocaleString('es-VE')}
                            </div>
                            {active && (
                              <div className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#047857]">
                                <Clock size={11} /> {formatRemainingTime(grant.expiresAt)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={statusLabel} />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-slate-600 hover:bg-slate-50"
                                onClick={() => copyTokenInfo(grant)}
                                title="Copiar datos"
                              >
                                {copiedId === grant.id ? <Check size={13} className="text-[#047857]" /> : <Copy size={13} />}
                              </button>
                              {active && (
                                <>
                                  <button
                                    type="button"
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                    onClick={() => onExtendAccess(grant.id, 48)}
                                  >
                                    <RefreshCw size={12} /> +48h
                                  </button>
                                  <button
                                    type="button"
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                                    onClick={() => onRevokeAccess(grant.id)}
                                  >
                                    <XCircle size={12} /> Revocar
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Registrar Nuevo Usuario y Asignar Rol (Interno conectado a Nómina vs Externo) */}
      {createModalOpen && (
        <div
          className="ls-modal-backdrop fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-user-modal-title"
          onClick={() => setCreateModalOpen(false)}
        >
          <div
            className="ls-modal ls-modal-panel flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-[#F8FAFD] px-6 py-4">
              <div>
                <h2 id="create-user-modal-title" className="text-[17px] font-bold text-slate-900">
                  Registrar Nuevo Usuario y Asignar Rol
                </h2>
                <p className="mt-0.5 text-[13px] text-slate-600">
                  Cree la cuenta en Firebase Auth sin cerrar su sesión actual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="ls-btn rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                aria-label="Cerrar modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitNewUser} className="ls-light-scroll flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
              {/* Selector de tipo de usuario: Interno vs Externo */}
              <div>
                <label className="text-[13px] font-medium text-slate-800">Tipo de usuario</label>
                <div className="mt-1.5 grid grid-cols-2 rounded-lg bg-slate-100 p-1" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={userType === 'interno'}
                    onClick={() => handleUserTypeSwitch('interno')}
                    className={`h-9 rounded-md text-[13px] font-semibold transition-colors ${
                      userType === 'interno'
                        ? 'bg-white text-[#1E3A8A] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Usuario Interno (Nómina)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={userType === 'externo'}
                    onClick={() => handleUserTypeSwitch('externo')}
                    className={`h-9 rounded-md text-[13px] font-semibold transition-colors ${
                      userType === 'externo'
                        ? 'bg-white text-[#1E3A8A] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Usuario Externo (Ej. Auditor)
                  </button>
                </div>
              </div>

              {createError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] text-[#B91C1C]">
                  <ShieldAlert size={15} className="mt-0.5 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              {/* Autocomplete conectado en tiempo real a Nómina (Usuario Interno) */}
              {userType === 'interno' && (
                <div className="relative rounded-xl border border-blue-200/70 bg-blue-500/[0.04] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[13px] font-semibold text-slate-800">
                      Seleccionar colaborador de la nómina ({state.employees.length} personas)
                    </label>
                    {state.employees.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPayrollDropdownOpen((v) => !v)}
                        className="text-xs font-medium text-[#2563EB] hover:underline"
                      >
                        {payrollDropdownOpen ? 'Ocultar lista' : 'Ver todos'}
                      </button>
                    )}
                  </div>
                  <div className="relative mt-1.5">
                    <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={payrollQuery}
                      onFocus={() => setPayrollDropdownOpen(true)}
                      onChange={(e) => {
                        setPayrollQuery(e.target.value);
                        setPayrollDropdownOpen(true);
                      }}
                      placeholder={
                        state.employees.length > 0
                          ? 'Filtrar por nombre, CI, cargo, gerencia o correo...'
                          : 'Aún no hay nómina cargada (puede completar los campos manualmente)'
                      }
                      className="h-9.5 w-full rounded-xl border border-slate-300 bg-white pr-8 pl-8.5 text-[13.5px] focus:border-[#2563EB] focus:outline-none"
                    />
                    {payrollQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayrollQuery('');
                          setNewEmployeeId('');
                          setNewPositionId('');
                          setPayrollDropdownOpen(true);
                        }}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        aria-label="Limpiar filtro"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {payrollDropdownOpen && state.employees.length > 0 && (
                    <div className="ls-light-scroll mt-2 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-md divide-y divide-slate-100">
                      {payrollMatches.length === 0 ? (
                        <div className="p-3 text-xs text-slate-500">Sin coincidencias en la nómina.</div>
                      ) : (
                        payrollMatches.map((emp) => {
                          const pos = state.positions.find((p) => p.id === emp.positionId);
                          const ger = state.gerencias.find((g) => g.id === emp.gerenciaId);
                          const hasAcc = employeeHasAccount(emp);
                          return (
                            <button
                              key={emp.id}
                              type="button"
                              onClick={() => selectPayrollEmployee(emp)}
                              className="ls-row-hover flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="truncate text-[13px] font-semibold text-slate-900">
                                    {emp.fullName}
                                  </span>
                                  {hasAcc && (
                                    <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-[#047857]">
                                      Con cuenta
                                    </span>
                                  )}
                                </div>
                                <div className="truncate text-xs text-slate-500">
                                  {pos?.title ?? emp.positionTitle ?? 'Cargo asignado'} · {ger?.sigla ?? ''} · {emp.email}
                                </div>
                              </div>
                              <span className="shrink-0 rounded-lg bg-blue-500/8 px-2.5 py-1 text-xs font-semibold text-[#1E3A8A]">
                                Seleccionar
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Datos generales */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[13px] font-medium text-slate-800">Nombre completo *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nombre y apellido"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[13px] font-medium text-slate-800">Correo electrónico *</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder={userType === 'externo' ? 'auditor@firma-externa.com' : 'usuario@lasante.com.ve'}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[13px] font-medium text-slate-800">Rol asignado *</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as RoleId)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_META[r].shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                {userType === 'externo' ? (
                  <div>
                    <label className="text-[13px] font-medium text-slate-800">Empresa / Entidad externa *</label>
                    <div className="relative mt-1">
                      <Building2 size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={externalOrg}
                        onChange={(e) => setExternalOrg(e.target.value)}
                        placeholder="Ej. FONDONORMA / ISO Consultores"
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-8 text-sm focus:border-[#1E3A8A] focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="text-[13px] font-medium text-slate-800">Cargo / Título</label>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Se autocompleta desde la nómina"
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                )}

                {userType === 'interno' && (newRole === ROLES.GERENTE_AREA || newRole === ROLES.COLABORADOR) && (
                  <div>
                    <label className="text-[13px] font-medium text-slate-800">Gerencia asignada</label>
                    <select
                      value={newGerenciaId}
                      onChange={(e) => setNewGerenciaId(e.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                    >
                      <option value="">Sin gerencia específica</option>
                      {state.gerencias.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.sigla} · {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {userType === 'interno' && (
                  <div>
                    <label className="text-[13px] font-medium text-slate-800">Sede</label>
                    <input
                      type="text"
                      value={newSede}
                      onChange={(e) => setNewSede(e.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                )}

                <div className={userType === 'externo' ? 'sm:col-span-2' : ''}>
                  <div className="flex items-center justify-between">
                    <label className="text-[13px] font-medium text-slate-800">Contraseña inicial *</label>
                    <button
                      type="button"
                      onClick={() => setNewPassword(generateTempPassword())}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline"
                    >
                      Generar aleatoria
                    </button>
                  </div>
                  <div className="relative mt-1">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-9 pl-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Vigencia de acceso obligatoria para Auditores y Usuarios Externos */}
              {requiresExpiry && (
                <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-900">
                    <Calendar size={14} className="text-[#1E3A8A]" />
                    Vigencia de acceso temporal * (máx. 1 mes para externos)
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Al cumplirse esta fecha, la plataforma bloqueará automáticamente el acceso con el aviso de período finalizado.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {[
                      { label: '7 días', days: 7 },
                      { label: '15 días', days: 15 },
                      { label: '30 días (1 mes)', days: 30 },
                    ].map((preset) => {
                      const presetDate = addDaysIsoDate(preset.days);
                      const isSelected = accessExpiryDate === presetDate;
                      return (
                        <button
                          key={preset.days}
                          type="button"
                          onClick={() => setAccessExpiryDate(presetDate)}
                          className={`h-8 rounded-lg border px-3 text-xs font-medium transition-colors ${
                            isSelected
                              ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                    <input
                      type="date"
                      required
                      min={todayDate}
                      max={userType === 'externo' ? maxExternalDate : undefined}
                      value={accessExpiryDate}
                      onChange={(e) => setAccessExpiryDate(e.target.value)}
                      className="tabular-nums h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-slate-700">
                <input
                  type="checkbox"
                  checked={sendResetOnCreate}
                  onChange={(e) => setSendResetOnCreate(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Enviar correo automático para que el usuario establezca su contraseña personal
              </label>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="inline-flex h-9.5 items-center rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="inline-flex h-9.5 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
                >
                  <UserPlus size={14} />
                  {creatingUser ? 'Creando cuenta...' : 'Crear cuenta y asignar rol'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Correo Corporativo Estructurado (Logo La Santé · Tipografía Serif · Enlace directo) */}
      {emailPreviewInput &&
        (() => {
          const built = buildCorporateEmailTemplate(emailPreviewInput);
          const previewHtml = buildCorporateEmailTemplate({
            ...emailPreviewInput,
            previewLogoUrl: `${window.location.origin}/logo-la-sante.png`,
          }).html;
          const handleCopyRich = async () => {
            const mode = await copyRichEmailToClipboard(built);
            setEmailCopied(true);
            onToast?.(
              mode === 'rich'
                ? 'Correo corporativo copiado con diseño (logo y letra serif). Péguelo directamente en Gmail u Outlook.'
                : 'Texto del correo copiado al portapapeles.'
            );
            setTimeout(() => setEmailCopied(false), 3000);
          };

          return (
            <div
              className="ls-modal-backdrop fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
              role="dialog"
              aria-modal="true"
              aria-labelledby="corporate-email-modal-title"
              onClick={() => setEmailPreviewInput(null)}
            >
              <div
                className="ls-modal ls-modal-panel flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-[#F8FAFD] px-6 py-4">
                  <div>
                    <h2 id="corporate-email-modal-title" className="text-[17px] font-bold text-slate-900">
                      Correo Corporativo · Laboratorios La Santé
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-slate-600">
                      Para: <strong>{built.recipientEmail}</strong> · Logo oficial, tipografía serif mediana y enlace de acceso{' '}
                      <span className="font-medium text-[#1E3A8A]">{built.appUrl}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmailPreviewInput(null)}
                    className="ls-btn rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                    aria-label="Cerrar vista previa de correo"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Selector de plantilla: Bienvenida vs Verificación de contraseña */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-white px-6 py-3">
                  <div className="inline-flex rounded-xl bg-slate-100 p-1" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={emailPreviewInput.kind === 'new_user'}
                      onClick={() =>
                        setEmailPreviewInput((prev) => (prev ? { ...prev, kind: 'new_user' } : prev))
                      }
                      className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${
                        emailPreviewInput.kind === 'new_user'
                          ? 'bg-white text-[#1E3A8A] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Notificación nuevo usuario
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={emailPreviewInput.kind === 'password_reset'}
                      onClick={() =>
                        setEmailPreviewInput((prev) =>
                          prev ? { ...prev, kind: 'password_reset' } : prev
                        )
                      }
                      className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${
                        emailPreviewInput.kind === 'password_reset'
                          ? 'bg-white text-[#6D28D9] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Verificación de contraseña
                    </button>
                  </div>

                  <span className="text-xs text-slate-500">
                    {isBrandedAutoEmailConfigured
                      ? 'Envío automático HTML activo (EmailJS)'
                      : 'Enlace Firebase enviado · Copie y pegue este correo con diseño en Gmail/Outlook'}
                  </span>
                </div>

                {/* Vista previa real aislada del correo HTML (Logo + Serif) */}
                <div className="ls-light-scroll flex-1 overflow-y-auto bg-[#F6F8FC] p-4">
                  <div className="mx-auto max-w-[640px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                    <div className="border-b border-slate-100 bg-[#F8FAFD] px-4 py-2.5 text-xs text-slate-600">
                      <strong>Asunto:</strong> {built.subject}
                    </div>
                    <iframe
                      title="Vista previa del correo corporativo Laboratorios La Santé"
                      srcDoc={previewHtml}
                      className="h-[460px] w-full border-0 bg-[#F6F8FC]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-[#F8FAFD] px-6 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyRich()}
                      className="ls-btn inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-4 text-[13px] font-semibold text-white shadow-xs hover:bg-[#172554]"
                    >
                      {emailCopied ? <Check size={14} /> : <Copy size={14} />}
                      {emailCopied ? 'Copiado con formato' : 'Copiar correo con diseño'}
                    </button>
                    <a
                      href={built.mailtoUrl}
                      className="no-underline ls-btn inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink size={14} /> Abrir en correo
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadCorporateEmailHtml(built)}
                      className="ls-btn inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download size={14} /> Descargar HTML
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmailPreviewInput(null)}
                    className="ls-btn inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
