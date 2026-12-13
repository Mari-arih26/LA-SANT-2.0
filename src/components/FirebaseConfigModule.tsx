import React, { useEffect, useState } from 'react';
import {
  Database,
  ShieldCheck,
  RefreshCw,
  Cloud,
  CheckCircle2,
  Users,
  UploadCloud,
  Lock,
} from 'lucide-react';
import { firebaseConfig, isFirebaseConfigured } from '../firebase/config';
import { listCloudUsers, updateCloudUserRole } from '../services/dataStore';
import { ROLE_META } from '../utils/rbac';
import type { Gerencia, RoleId, SessionMode, UserProfile } from '../types/hr';

interface FirebaseConfigModuleProps {
  sessionMode: SessionMode;
  currentUser: UserProfile;
  gerencias: Gerencia[];
  onResetDemoData: () => void;
  onSeedCloudCatalog: () => Promise<void>;
  onToast: (msg: string) => void;
}

const ROLE_OPTIONS: RoleId[] = [
  'admin_planificacion',
  'admin_captacion',
  'gerente_area',
  'colaborador',
  'auditor_sgc',
];

export default function FirebaseConfigModule({
  sessionMode,
  currentUser,
  gerencias,
  onResetDemoData,
  onSeedCloudCatalog,
  onToast,
}: FirebaseConfigModuleProps) {
  const [cloudUsers, setCloudUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [savingUid, setSavingUid] = useState<string | null>(null);

  const isCloudAdmin =
    sessionMode === 'firebase' && currentUser.role === 'admin_planificacion';

  const fetchUsers = async () => {
    if (!isCloudAdmin) return;
    setLoadingUsers(true);
    try {
      const users = await listCloudUsers();
      setCloudUsers(users);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'No fue posible cargar los usuarios.');
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    void fetchUsers();
  }, [isCloudAdmin]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedCloudCatalog();
    } finally {
      setSeeding(false);
    }
  };

  const handleRoleChange = async (
    target: UserProfile,
    nextRole: RoleId,
    nextGerenciaId: string | null
  ) => {
    setSavingUid(target.uid);
    try {
      await updateCloudUserRole(target.uid, {
        role: nextRole,
        gerenciaId: nextGerenciaId,
        title: ROLE_META[nextRole].label,
      });
      setCloudUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid
            ? { ...u, role: nextRole, gerenciaId: nextGerenciaId }
            : u
        )
      );
      onToast(`Rol actualizado en Firestore para ${target.email}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error al actualizar el rol.');
    } finally {
      setSavingUid(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            Arquitectura Firebase y Seguridad RBAC
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Estado de conexión con Firebase Authentication (Google), Cloud Firestore y gobierno de roles por colección.
          </p>
        </div>

        {sessionMode === 'demo' ? (
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-xs font-semibold text-red-800 hover:bg-red-50"
            onClick={onResetDemoData}
          >
            <RefreshCw size={14} /> Restablecer Datos de Demostración
          </button>
        ) : (
          isCloudAdmin && (
            <button
              type="button"
              disabled={seeding}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 text-xs font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-60"
              onClick={handleSeed}
            >
              <UploadCloud size={14} />
              {seeding ? 'Sincronizando catálogo...' : 'Cargar Catálogo Base SGI en Cloud Firestore'}
            </button>
          )
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-2 flex items-center gap-2 font-bold text-slate-900">
            <Cloud size={18} className="text-[#0F4C81]" /> Firebase Authentication
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            Autenticación federada con Google verificada y perfilamiento RBAC persistido en <code className="rounded bg-slate-100 px-1">users/&#123;uid&#125;</code>.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                sessionMode === 'firebase'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-blue-200 bg-blue-50 text-blue-800'
              }`}
            >
              {sessionMode === 'firebase' ? 'Sesión Google Activa' : 'Sesión en Modo Demo Local'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-2 flex items-center gap-2 font-bold text-slate-900">
            <Database size={18} className="text-[#0D9488]" /> Cloud Firestore
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            Proyecto: <strong className="text-slate-900">{firebaseConfig.projectId || 'No configurado'}</strong>
            <br />
            Base de datos:{' '}
            <code className="rounded bg-slate-100 px-1 text-[11px]">
              {firebaseConfig.firestoreDatabaseId || '(default)'}
            </code>
          </p>
          <div className="mt-3">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 size={12} /> {isFirebaseConfigured ? 'Aprovisionado y desplegado' : 'Pendiente'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-2 flex items-center gap-2 font-bold text-slate-900">
            <ShieldCheck size={18} className="text-[#0F4C81]" /> Reglas de Seguridad (Zero-Trust)
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            Aislamiento PII en <code className="rounded bg-slate-100 px-1">users</code> y <code className="rounded bg-slate-100 px-1">employees</code>, bloqueos de estado terminal y bitácoras inmutables append-only.
          </p>
          <div className="mt-3">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <Lock size={12} /> firestore.rules desplegadas
            </span>
          </div>
        </div>
      </div>

      {isCloudAdmin ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
                <Users size={16} className="text-[#0F4C81]" /> Directorio de Usuarios Cloud y Roles RBAC
              </h2>
              <p className="text-xs text-slate-600">
                Asigne roles institucionales y gerencias a los usuarios autenticados con Google en Cloud Firestore.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchUsers}
              disabled={loadingUsers}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw size={13} className={loadingUsers ? 'animate-spin' : ''} /> Actualizar
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[11.5px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Rol RBAC</th>
                  <th className="px-4 py-3">Gerencia Asignada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {cloudUsers.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-6 text-center text-xs text-slate-500">
                      {loadingUsers ? 'Cargando usuarios desde Cloud Firestore...' : 'No hay usuarios registrados aún.'}
                    </td>
                  </tr>
                ) : (
                  cloudUsers.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{u.displayName}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                          value={u.role}
                          disabled={savingUid === u.uid}
                          onChange={(e) =>
                            void handleRoleChange(u, e.target.value as RoleId, u.gerenciaId)
                          }
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_META[r].shortLabel}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                          value={u.gerenciaId ?? ''}
                          disabled={savingUid === u.uid}
                          onChange={(e) =>
                            void handleRoleChange(u, u.role, e.target.value || null)
                          }
                        >
                          <option value="">Sin gerencia fija (Corporativo)</option>
                          {gerencias.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.sigla} — {g.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-5 text-[13px] text-slate-700">
          <div className="font-semibold text-[#0F4C81]">
            Modo Exploración Local activo
          </div>
          <p className="mt-1 leading-relaxed">
            Su proyecto Firebase (<strong>{firebaseConfig.projectId}</strong>) ya está aprovisionado con Cloud Firestore y reglas de seguridad desplegadas. Cierre sesión e inicie con su cuenta de <strong>Google</strong> para operar en vivo contra Cloud Firestore y gestionar roles de usuarios.
          </p>
        </div>
      )}
    </div>
  );
}
