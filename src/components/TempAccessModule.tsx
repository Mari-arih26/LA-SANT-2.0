import React, { useState } from 'react';
import { KeyRound, Plus, Clock, XCircle, RefreshCw, Copy, Check, ShieldCheck } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { ROLES, isGrantActive, formatRemainingTime } from '../utils/rbac';
import type { AppState, RoleId, TempAccessType, TemporaryAccessGrant } from '../types/hr';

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
  state: AppState;
  onGrantAccess: (input: NewTempAccessInput) => void;
  onRevokeAccess: (grantId: string) => void;
  onExtendAccess: (grantId: string, extraHours: number) => void;
  onToast?: (msg: string) => void;
}

export default function TempAccessModule({
  state,
  onGrantAccess,
  onRevokeAccess,
  onExtendAccess,
  onToast,
}: TempAccessModuleProps) {
  const [grantType, setGrantType] = useState<TempAccessType>('gerente_dc_edit');
  const [selectedTargetEmail, setSelectedTargetEmail] = useState('');
  const [selectedDcId, setSelectedDcId] = useState(state.jobDescriptions[0]?.id ?? '');
  const [durationHours, setDurationHours] = useState(48);
  const [reason, setReason] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-[#1E3A8A]">Gestión de Accesos Temporales (RBAC)</h1>
        <p className="mt-1 text-[13.5px] text-slate-600">
          Otorgue, configure duración, monitoree o revoque permisos temporales para edición de DC por Gerentes de Área y firmas digitales de Colaboradores.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#DDD6FE] bg-white shadow-2xs">
        <div className="border-b border-[#DDD6FE] bg-[#F5F3FF]/60 px-5 py-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#6D28D9]">
            <KeyRound size={16} /> Habilitar Nuevo Acceso Temporal
          </h2>
          <p className="text-xs text-slate-600">El permiso expira automáticamente al cumplirse el plazo configurado y queda registrado en auditoría.</p>
        </div>
        <form onSubmit={handleCreateGrant} className="flex flex-col gap-4 p-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold transition ${
                grantType === 'gerente_dc_edit'
                  ? 'bg-[#6D28D9] text-white'
                  : 'border border-[#DDD6FE] bg-[#F5F3FF]/50 text-[#6D28D9] hover:bg-[#EDE9FE]'
              }`}
              onClick={() => { setGrantType('gerente_dc_edit'); setSelectedTargetEmail(''); }}
            >
              Permiso Edición/Validación DC (Gerente de Área)
            </button>
            <button
              type="button"
              className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold transition ${
                grantType === 'colaborador_dc_sign'
                  ? 'bg-[#6D28D9] text-white'
                  : 'border border-[#DDD6FE] bg-[#F5F3FF]/50 text-[#6D28D9] hover:bg-[#EDE9FE]'
              }`}
              onClick={() => { setGrantType('colaborador_dc_sign'); setSelectedTargetEmail(''); }}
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
                  <option key={t.email} value={t.email}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-800">Descripción de Cargo (DC)</label>
              <select className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none" value={selectedDcId} onChange={(e) => setSelectedDcId(e.target.value)} required>
                {state.jobDescriptions.map((dc) => (
                  <option key={dc.id} value={dc.id}>{dc.sgiCode} — {dc.title} ({dc.version})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-800">Duración / Vigencia</label>
              <select className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none" value={durationHours} onChange={(e) => setDurationHours(Number(e.target.value))}>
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
              <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#6D28D9] focus:outline-none" placeholder="Ej. Validar actualizaciones técnicas de laboratorio antes de emitir versión vigente" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <button type="submit" className="inline-flex h-9.5 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-4 text-sm font-semibold text-white transition hover:bg-[#5B21B6]">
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
          <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#047857]">
            <ShieldCheck size={12} /> {state.temporaryAccess.filter((g) => isGrantActive(g)).length} activos
          </span>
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
              {state.temporaryAccess.map((grant) => {
                const active = isGrantActive(grant);
                const statusLabel = !grant.active ? 'Revocado' : active ? 'Activo' : 'Acceso vencido';
                return (
                  <tr key={grant.id} className="transition hover:bg-[#F5F3FF]/35">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{grant.targetName}</div>
                      <div className="text-xs text-slate-500">
                        {grant.targetEmail} · <strong className="text-[#6D28D9]">{grant.type === 'gerente_dc_edit' ? 'Edición Gerente' : 'Firma Colaborador'}</strong>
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
                    <td className="px-4 py-3.5"><StatusBadge status={statusLabel} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" className="inline-flex h-8 items-center rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 text-[#6D28D9] transition hover:bg-[#EDE9FE]" onClick={() => copyTokenInfo(grant)} title="Copiar token">
                          {copiedId === grant.id ? <Check size={13} className="text-[#059669]" /> : <Copy size={13} />}
                        </button>
                        {active && (
                          <>
                            <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]" onClick={() => onExtendAccess(grant.id, 48)}>
                              <RefreshCw size={12} /> +48h
                            </button>
                            <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEE2E2]/60" onClick={() => onRevokeAccess(grant.id)}>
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
  );
}
