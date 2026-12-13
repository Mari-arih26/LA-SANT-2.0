import React, { useMemo, useState } from 'react';
import {
  KeyRound,
  Plus,
  Clock,
  XCircle,
  RefreshCw,
  Copy,
  Check,
  ShieldCheck,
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
  Sparkles,
  CloudUpload,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import { ROLES, ROLE_META, isGrantActive, formatRemainingTime } from '../utils/rbac';
import { isFirebaseConfigured } from '../firebase/config';
import type {
  AppState,
  NewUserAccountInput,
  RoleId,
  TempAccessType,
  TemporaryAccessGrant,
  UserProfile,
} from '../types/hr';

export interface NewTempAccessInput {
  type: TempAccessType;
  targetEmail: string;
  targetName: string;
  targetRole: RoleId;
  employeeId?: string | null;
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
    updates: Partial<Pick<UserProfile, 'displayName' | 'title' | 'role' | 'gerenciaId' | 'employeeId' | 'sede' | 'active'>>
  ) => Promise<void>;
  onSendUserResetEmail: (email: string) => Promise<void>;
  onSeedCloudData?: () => Promise<void>;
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
  onSeedCloudData,
  onGrantAccess,
  onRevokeAccess,
  onExtendAccess,
  onToast,
}: TempAccessModuleProps) {
  const [activeTab, setActiveTab] = useState<'usuarios' | 'temporales'>('usuarios');

  // --- Estado Tab 1: Directorio de Usuarios y Roles ---
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [createError, setCreateError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<RoleId>(ROLES.GERENTE_AREA);
  const [newTitle, setNewTitle] = useState('');
  const [newGerenciaId, setNewGerenciaId] = useState<string>(state.gerencias[0]?.id ?? '');
  const [newEmployeeId, setNewEmployeeId] = useState<string>('');
  const [newSede, setNewSede] = useState('PLANTA BOLEITA — Caracas');
  const [newPassword, setNewPassword] = useState(() => generateTempPassword());
  const [sendResetOnCreate, setSendResetOnCreate] = useState(true);

  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<RoleId>(ROLES.GERENTE_AREA);
  const [editGerenciaId, setEditGerenciaId] = useState<string>('');
  const [editTitle, setEditTitle] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [seedingCloud, setSeedingCloud] = useState(false);

  // --- Estado Tab 2: Ventanas de Acceso Temporal ---
  const [grantType, setGrantType] = useState<TempAccessType>('gerente_dc_edit');
  const [selectedTargetEmail, setSelectedTargetEmail] = useState('');
  const [selectedDcId, setSelectedDcId] = useState(state.jobDescriptions[0]?.id ?? '');
  const [durationHours, setDurationHours] = useState(48);
  const [reason, setReason] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [grantSearch, setGrantSearch] = useState('');
  const [grantStatusFilter, setGrantStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const userStats = useMemo(() => {
    const total = state.users.length;
    const active = state.users.filter((u) => u.active !== false).length;
    const suspended = total - active;
    const managers = state.users.filter((u) => u.role === ROLES.GERENTE_AREA).length;
    return { total, active, suspended, managers };
  }, [state.users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return state.users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      const isActive = u.active !== false;
      if (statusFilter === 'active' && !isActive) return false;
      if (statusFilter === 'suspended' && isActive) return false;
      if (!q) return true;
      const gerName = state.gerencias.find((g) => g.id === u.gerenciaId)?.name ?? '';
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.title.toLowerCase().includes(q) ||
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

  const managerTargets = state.gerencias.map((g) => ({
    email: g.managerEmail,
    name: g.managerName,
    label: `${g.managerName} (${g.name})`,
    gerenciaName: g.name,
  }));

  const employeeTargets = state.employees.map((e) => {
    const pos = state.positions.find((p) => p.id === e.positionId);
    const ger = state.gerencias.find((g) => g.id === e.gerenciaId);
    return {
      employeeId: e.id,
      email: e.email,
      name: e.fullName,
      dcId: pos?.dcId ?? '',
      label: `${e.fullName} — ${pos?.title ?? 'Sin cargo'} (${e.dcSigned ? 'Firmada' : 'Sin firmar'})`,
      gerenciaName: ger?.name ?? '',
    };
  });

  const handleSubmitNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    if (!newName.trim() || !newEmail.trim() || newPassword.length < 8) {
      setCreateError('Complete nombre, correo corporativo y una contraseña inicial de al menos 8 caracteres.');
      return;
    }
    const needsGerencia = newRole === ROLES.GERENTE_AREA || newRole === ROLES.COLABORADOR;
    setCreatingUser(true);
    try {
      const linkedEmp = newEmployeeId ? state.employees.find((emp) => emp.id === newEmployeeId) : undefined;
      await onCreateUser({
        displayName: newName.trim(),
        email: newEmail.trim().toLowerCase(),
        password: newPassword,
        role: newRole,
        title: newTitle.trim() || ROLE_META[newRole].shortLabel,
        gerenciaId: needsGerencia ? (linkedEmp?.gerenciaId || newGerenciaId || null) : null,
        employeeId: linkedEmp?.id,
        positionId: linkedEmp?.positionId,
        sede: newSede.trim() || 'PLANTA BOLEITA — Caracas',
        sendResetEmail: sendResetOnCreate,
      });
      setNewName('');
      setNewEmail('');
      setNewTitle('');
      setNewEmployeeId('');
      setNewPassword(generateTempPassword());
      setShowCreateForm(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'No fue posible registrar el usuario.');
    } finally {
      setCreatingUser(false);
    }
  };

  const startEditingUser = (u: UserProfile) => {
    setEditingUid(u.uid);
    setEditRole(u.role);
    setEditGerenciaId(u.gerenciaId ?? '');
    setEditTitle(u.title);
  };

  const saveEditedUser = async (uid: string) => {
    setSavingEdit(true);
    try {
      const needsGerencia = editRole === ROLES.GERENTE_AREA || editRole === ROLES.COLABORADOR;
      await onUpdateUser(uid, {
        role: editRole,
        gerenciaId: needsGerencia ? (editGerenciaId || null) : null,
        title: editTitle.trim(),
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

  const handleSeedCloud = async () => {
    if (!onSeedCloudData) return;
    setSeedingCloud(true);
    try {
      await onSeedCloudData();
    } finally {
      setSeedingCloud(false);
    }
  };

  const handleCreateGrant = (e: React.FormEvent) => {
    e.preventDefault();
    if (grantType === 'gerente_dc_edit') {
      const target = managerTargets.find((m) => m.email === selectedTargetEmail) ?? managerTargets[0];
      const dc = state.jobDescriptions.find((d) => d.id === selectedDcId);
      if (!target || !dc) return;
      onGrantAccess({
        type: 'gerente_dc_edit',
        targetEmail: target.email,
        targetName: target.name,
        targetRole: ROLES.GERENTE_AREA,
        dcId: dc.id,
        dcTitle: dc.title,
        gerenciaName: target.gerenciaName,
        durationHours: Number(durationHours),
        reason: reason.trim() || 'Revisión técnica y validación gerencial de Descripción de Cargo.',
      });
    } else {
      const target = employeeTargets.find((emp) => emp.email === selectedTargetEmail) ?? employeeTargets[0];
      const dc = state.jobDescriptions.find((d) => d.id === (target?.dcId || selectedDcId));
      if (!target || !dc) {
        onToast?.('El colaborador seleccionado no tiene una Descripción de Cargo montada aún.');
        return;
      }
      onGrantAccess({
        type: 'colaborador_dc_sign',
        targetEmail: target.email,
        targetName: target.name,
        targetRole: ROLES.COLABORADOR,
        employeeId: target.employeeId,
        dcId: dc.id,
        dcTitle: dc.title,
        gerenciaName: target.gerenciaName,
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
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#1E3A8A]">
            Administración de Usuarios, Roles y Accesos
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Gestione cuentas corporativas, asigne permisos por portal (RBAC), suspenda accesos y controle ventanas temporales de edición o firma.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isFirebaseConfigured && onSeedCloudData && (
            <button
              type="button"
              onClick={handleSeedCloud}
              disabled={seedingCloud}
              className="inline-flex h-9.5 items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:opacity-60"
            >
              <CloudUpload size={14} />
              {seedingCloud ? 'Sincronizando datos...' : 'Inicializar catálogo en la nube'}
            </button>
          )}
          {activeTab === 'usuarios' && (
            <button
              type="button"
              onClick={() => {
                setShowCreateForm((v) => !v);
                setCreateError('');
              }}
              className="inline-flex h-9.5 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#5B21B6]"
            >
              <UserPlus size={15} />
              {showCreateForm ? 'Ocultar formulario' : 'Registrar Nuevo Usuario'}
            </button>
          )}
        </div>
      </div>

      {/* Pestañas principales */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('usuarios')}
          className={`inline-flex h-9.5 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition ${
            activeTab === 'usuarios'
              ? 'bg-[#1E3A8A] text-white shadow-2xs'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Users size={15} />
          Directorio de Usuarios y Roles
          <span
            className={`tabular-nums rounded-full px-2 py-0.5 text-[11px] font-bold ${
              activeTab === 'usuarios' ? 'bg-white/20 text-white' : 'bg-[#EFF6FF] text-[#1D4ED8]'
            }`}
          >
            {userStats.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('temporales')}
          className={`inline-flex h-9.5 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition ${
            activeTab === 'temporales'
              ? 'bg-[#6D28D9] text-white shadow-2xs'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <KeyRound size={15} />
          Ventanas de Acceso Temporal
          <span
            className={`tabular-nums rounded-full px-2 py-0.5 text-[11px] font-bold ${
              activeTab === 'temporales' ? 'bg-white/20 text-white' : 'bg-[#F5F3FF] text-[#6D28D9]'
            }`}
          >
            {activeGrantsCount}
          </span>
        </button>
      </div>

      {activeTab === 'usuarios' ? (
        <div className="flex flex-col gap-6">
          {/* KPIs semánticos de usuarios */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 border-t-[3px] border-t-[#1D4ED8] bg-white p-4 shadow-2xs">
              <div className="text-xs font-semibold text-slate-500">Cuentas Registradas</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-[#1E3A8A]">{userStats.total}</div>
              <div className="mt-1 text-[11.5px] text-slate-500">5 perfiles RBAC institucionales</div>
            </div>
            <div className="rounded-xl border border-slate-200 border-t-[3px] border-t-[#059669] bg-white p-4 shadow-2xs">
              <div className="text-xs font-semibold text-slate-500">Accesos Activos</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-[#047857]">{userStats.active}</div>
              <div className="mt-1 text-[11.5px] text-slate-500">Habilitados para iniciar sesión</div>
            </div>
            <div className="rounded-xl border border-slate-200 border-t-[3px] border-t-[#7C3AED] bg-white p-4 shadow-2xs">
              <div className="text-xs font-semibold text-slate-500">Gerentes de Área</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-[#6D28D9]">{userStats.managers}</div>
              <div className="mt-1 text-[11.5px] text-slate-500">Validación de organigramas y DC</div>
            </div>
            <div className="rounded-xl border border-slate-200 border-t-[3px] border-t-[#DC2626] bg-white p-4 shadow-2xs">
              <div className="text-xs font-semibold text-slate-500">Accesos Suspendidos</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-[#B91C1C]">{userStats.suspended}</div>
              <div className="mt-1 text-[11.5px] text-slate-500">Bloqueo inmediato de sesión</div>
            </div>
          </div>

          {/* Formulario de creación de cuenta */}
          {showCreateForm && (
            <div className="overflow-hidden rounded-xl border border-[#DDD6FE] bg-white shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD6FE] bg-[#F5F3FF]/70 px-5 py-4">
                <div>
                  <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#6D28D9]">
                    <UserPlus size={16} /> Registrar Nuevo Usuario y Asignar Rol
                  </h2>
                  <p className="text-xs text-slate-600">
                    La cuenta se crea sin cerrar su sesión actual y queda vinculada de inmediato al rol y gerencia seleccionados.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-800"
                  aria-label="Cerrar formulario"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmitNewUser} className="flex flex-col gap-4 p-5">
                {createError && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
                    <ShieldAlert size={15} className="mt-0.5 shrink-0" />
                    <span>{createError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Nombre completo *</label>
                    <input
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Ej. Ing. Carlos Mendoza"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-800">Correo electrónico corporativo *</label>
                    <input
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="usuario@lasante.com.ve"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-800">Portal / Rol asignado *</label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as RoleId)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_META[r].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-800">Cargo / Título</label>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Ej. Gerente de Operaciones"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                    />
                  </div>

                  {(newRole === ROLES.GERENTE_AREA || newRole === ROLES.COLABORADOR) && (
                    <div>
                      <label className="text-xs font-semibold text-slate-800">Gerencia asignada</label>
                      <select
                        value={newGerenciaId}
                        onChange={(e) => setNewGerenciaId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                      >
                        <option value="">Sin gerencia específica</option>
                        {state.gerencias.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.sigla} — {g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {newRole === ROLES.COLABORADOR && (
                    <div>
                      <label className="text-xs font-semibold text-slate-800">Vincular con ficha de colaborador</label>
                      <select
                        value={newEmployeeId}
                        onChange={(e) => {
                          const empId = e.target.value;
                          setNewEmployeeId(empId);
                          const emp = state.employees.find((x) => x.id === empId);
                          if (emp) {
                            if (!newName.trim()) setNewName(emp.fullName);
                            if (!newEmail.trim()) setNewEmail(emp.email);
                            setNewGerenciaId(emp.gerenciaId);
                            const pos = state.positions.find((p) => p.id === emp.positionId);
                            if (pos && !newTitle.trim()) setNewTitle(pos.title);
                          }
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                      >
                        <option value="">Opcional: seleccionar de nómina...</option>
                        {state.employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.fullName} ({emp.email})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-semibold text-slate-800">Sede</label>
                    <input
                      type="text"
                      value={newSede}
                      onChange={(e) => setNewSede(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-800">Contraseña inicial *</label>
                      <button
                        type="button"
                        onClick={() => setNewPassword(generateTempPassword())}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9] hover:underline"
                      >
                        <Sparkles size={11} /> Generar segura
                      </button>
                    </div>
                    <div className="relative mt-1">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm focus:border-[#6D28D9] focus:outline-none"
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

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={sendResetOnCreate}
                      onChange={(e) => setSendResetOnCreate(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-[#6D28D9]"
                    />
                    Enviar correo automático para que el usuario establezca su propia contraseña
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={creatingUser}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-4 text-xs font-semibold text-white transition hover:bg-[#5B21B6] disabled:opacity-50"
                    >
                      <UserPlus size={14} />
                      {creatingUser ? 'Creando cuenta...' : 'Crear Cuenta y Asignar Rol'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Filtros y tabla de usuarios */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBEAFE] bg-[#EFF6FF]/60 px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1E3A8A]">Directorio Institucional de Accesos</h2>
                <p className="text-xs text-slate-600">
                  Administre los roles asignados, envíe enlaces de restablecimiento de clave o suspenda accesos al instante.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Buscar nombre, correo o gerencia..."
                    className="h-9 w-56 rounded-lg border border-slate-300 bg-white pr-3 pl-8 text-xs focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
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
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="all">Todos los estados</option>
                  <option value="active">Activos</option>
                  <option value="suspended">Suspendidos</option>
                </select>
                {hasUserFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserSearch('');
                      setRoleFilter('all');
                      setStatusFilter('all');
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    <X size={13} /> Limpiar
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[11.5px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Usuario y Correo</th>
                    <th className="px-4 py-3">Rol / Portal</th>
                    <th className="px-4 py-3">Gerencia / Sede</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                        No se encontraron usuarios con los filtros aplicados.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isActive = u.active !== false;
                      const isSelf = u.uid === currentUser.uid;
                      const isEditing = editingUid === u.uid;
                      const ger = state.gerencias.find((g) => g.id === u.gerenciaId);
                      const roleMeta = ROLE_META[u.role];

                      return (
                        <tr key={u.uid} className={`transition hover:bg-[#F8FAFC] ${!isActive ? 'bg-slate-50/70 opacity-80' : ''}`}>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900">{u.displayName}</span>
                              {isSelf && (
                                <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-bold text-[#1D4ED8]">
                                  Tú
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">{u.email}</div>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="mt-1.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-[#6D28D9] focus:outline-none"
                                placeholder="Cargo / Título"
                              />
                            ) : (
                              <div className="mt-0.5 text-[11.5px] text-slate-600">{u.title}</div>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            {isEditing ? (
                              <select
                                value={editRole}
                                onChange={(e) => setEditRole(e.target.value as RoleId)}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium focus:border-[#6D28D9] focus:outline-none"
                              >
                                {ROLE_OPTIONS.map((r) => (
                                  <option key={r} value={r}>
                                    {ROLE_META[r].shortLabel}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleMeta.badgeClass}`}>
                                {roleMeta.shortLabel}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-xs text-slate-700">
                            {isEditing && (editRole === ROLES.GERENTE_AREA || editRole === ROLES.COLABORADOR) ? (
                              <select
                                value={editGerenciaId}
                                onChange={(e) => setEditGerenciaId(e.target.value)}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#6D28D9] focus:outline-none"
                              >
                                <option value="">Sin gerencia</option>
                                {state.gerencias.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {g.sigla} — {g.name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <>
                                <div className="font-medium text-slate-800">{ger ? `${ger.sigla} — ${ger.name}` : 'Corporativo (Todas)'}</div>
                                <div className="text-[11.5px] text-slate-500">{u.sede ?? 'PLANTA BOLEITA — Caracas'}</div>
                              </>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            <StatusBadge status={isActive ? 'Activo' : 'Revocado'} />
                          </td>

                          <td className="px-4 py-3.5">
                            {isEditing ? (
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  disabled={savingEdit}
                                  onClick={() => saveEditedUser(u.uid)}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#059669] px-3 text-xs font-semibold text-white hover:bg-[#047857] disabled:opacity-50"
                                >
                                  <Check size={13} /> Guardar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingUid(null)}
                                  className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditingUser(u)}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
                                  title="Editar rol o gerencia"
                                >
                                  <Edit3 size={12} /> Rol
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void onSendUserResetEmail(u.email)}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 text-xs font-semibold text-[#6D28D9] transition hover:bg-[#EDE9FE]"
                                  title="Enviar correo para restablecer contraseña"
                                >
                                  <Mail size={12} /> Clave
                                </button>
                                {!isSelf && (
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleUserActive(u)}
                                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
                                      isActive
                                        ? 'border-red-200 bg-white text-[#B91C1C] hover:bg-[#FEE2E2]/60'
                                        : 'border-[#D1FAE5] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]'
                                    }`}
                                  >
                                    {isActive ? (
                                      <>
                                        <XCircle size={12} /> Suspender
                                      </>
                                    ) : (
                                      <>
                                        <CheckCircle2 size={12} /> Reactivar
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* TAB 2: Ventanas de Acceso Temporal */
        <div className="flex flex-col gap-6">
          <div className="overflow-hidden rounded-xl border border-[#DDD6FE] bg-white shadow-2xs">
            <div className="border-b border-[#DDD6FE] bg-[#F5F3FF]/60 px-5 py-4">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#6D28D9]">
                <KeyRound size={16} /> Habilitar Nuevo Acceso Temporal
              </h2>
              <p className="text-xs text-slate-600">
                El permiso expira automáticamente al cumplirse el plazo configurado y queda registrado en auditoría.
              </p>
            </div>
            <form onSubmit={handleCreateGrant} className="flex flex-col gap-4 p-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={`inline-flex h-8.5 items-center rounded-lg px-3.5 text-xs font-semibold transition ${
                    grantType === 'gerente_dc_edit'
                      ? 'bg-[#6D28D9] text-white'
                      : 'border border-[#DDD6FE] bg-[#F5F3FF]/50 text-[#6D28D9] hover:bg-[#EDE9FE]'
                  }`}
                  onClick={() => {
                    setGrantType('gerente_dc_edit');
                    setSelectedTargetEmail('');
                  }}
                >
                  Permiso Edición/Validación DC (Gerente de Área)
                </button>
                <button
                  type="button"
                  className={`inline-flex h-8.5 items-center rounded-lg px-3.5 text-xs font-semibold transition ${
                    grantType === 'colaborador_dc_sign'
                      ? 'bg-[#6D28D9] text-white'
                      : 'border border-[#DDD6FE] bg-[#F5F3FF]/50 text-[#6D28D9] hover:bg-[#EDE9FE]'
                  }`}
                  onClick={() => {
                    setGrantType('colaborador_dc_sign');
                    setSelectedTargetEmail('');
                  }}
                >
                  Acceso Temporal de Firma DC (Colaborador)
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-[1.2fr_1.2fr_180px]">
                <div>
                  <label className="text-xs font-semibold text-slate-800">
                    {grantType === 'gerente_dc_edit' ? 'Gerente de Área' : 'Colaborador'}
                  </label>
                  <select
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                    value={selectedTargetEmail}
                    onChange={(e) => {
                      setSelectedTargetEmail(e.target.value);
                      if (grantType === 'colaborador_dc_sign') {
                        const found = employeeTargets.find((t) => t.email === e.target.value);
                        if (found?.dcId) setSelectedDcId(found.dcId);
                      }
                    }}
                    required
                  >
                    <option value="">Seleccione destinatario...</option>
                    {(grantType === 'gerente_dc_edit' ? managerTargets : employeeTargets).map((t) => (
                      <option key={t.email} value={t.email}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-800">Descripción de Cargo (DC)</label>
                  <select
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                    value={selectedDcId}
                    onChange={(e) => setSelectedDcId(e.target.value)}
                    required
                  >
                    {state.jobDescriptions.map((dc) => (
                      <option key={dc.id} value={dc.id}>
                        {dc.sgiCode} — {dc.title} ({dc.version})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-800">Duración / Vigencia</label>
                  <select
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                  >
                    <option value={12}>12 horas</option>
                    <option value={24}>24 horas (1 día)</option>
                    <option value={48}>48 horas (2 días)</option>
                    <option value={72}>72 horas (3 días)</option>
                    <option value={168}>7 días calendario</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[260px] flex-1">
                  <label className="text-xs font-semibold text-slate-800">Motivo / Instrucción para el usuario</label>
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
                    placeholder="Ej. Validar actualizaciones técnicas de laboratorio antes de emitir versión vigente"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-9.5 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-4 text-sm font-semibold text-white transition hover:bg-[#5B21B6]"
                >
                  <Plus size={15} /> Otorgar Acceso Temporal
                </button>
              </div>
            </form>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBEAFE] bg-[#EFF6FF]/60 px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1E3A8A]">Monitoreo de Ventanas de Acceso</h2>
                <p className="text-xs text-slate-600">Control en tiempo real de permisos activos, vencidos y revocados</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={grantSearch}
                    onChange={(e) => setGrantSearch(e.target.value)}
                    placeholder="Filtrar destinatario o token..."
                    className="h-8.5 w-48 rounded-lg border border-slate-300 bg-white pr-3 pl-8 text-xs focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <select
                  value={grantStatusFilter}
                  onChange={(e) => setGrantStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                  className="h-8.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
                >
                  <option value="all">Todos</option>
                  <option value="active">Activos</option>
                  <option value="inactive">Vencidos / Revocados</option>
                </select>
                <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#047857]">
                  <ShieldCheck size={12} /> {activeGrantsCount} activos
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[11.5px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Tipo y Destinatario</th>
                    <th className="px-4 py-3">Descripción de Cargo</th>
                    <th className="px-4 py-3">Token / Vigencia</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredGrants.map((grant) => {
                    const active = isGrantActive(grant);
                    const statusLabel = !grant.active ? 'Revocado' : active ? 'Activo' : 'Acceso vencido';
                    return (
                      <tr key={grant.id} className="transition hover:bg-[#F5F3FF]/35">
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900">{grant.targetName}</div>
                          <div className="text-xs text-slate-500">
                            {grant.targetEmail} ·{' '}
                            <strong className="text-[#6D28D9]">
                              {grant.type === 'gerente_dc_edit' ? 'Edición Gerente' : 'Firma Colaborador'}
                            </strong>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="text-[13px] font-medium text-slate-800">{grant.dcTitle}</div>
                          <div className="text-xs text-slate-500">{grant.reason}</div>
                        </td>
                        <td className="tabular-nums px-4 py-3.5 text-xs">
                          <div className="font-semibold text-[#1E3A8A]">{grant.accessToken}</div>
                          <div className="text-slate-600">Expira: {new Date(grant.expiresAt).toLocaleString('es-VE')}</div>
                          {active && (
                            <div className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#047857]">
                              <Clock size={11} /> {formatRemainingTime(grant.expiresAt)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={statusLabel} />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              className="inline-flex h-8 items-center rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 text-[#6D28D9] transition hover:bg-[#EDE9FE]"
                              onClick={() => copyTokenInfo(grant)}
                              title="Copiar token"
                            >
                              {copiedId === grant.id ? <Check size={13} className="text-[#059669]" /> : <Copy size={13} />}
                            </button>
                            {active && (
                              <>
                                <button
                                  type="button"
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
                                  onClick={() => onExtendAccess(grant.id, 48)}
                                >
                                  <RefreshCw size={12} /> +48h
                                </button>
                                <button
                                  type="button"
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEE2E2]/60"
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
          </div>
        </div>
      )}
    </div>
  );
}
