import React, { useState } from 'react';
import { ShieldCheck, Clock, PenTool, CheckCircle2, Lock, FileText } from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import SignatureModal from './SignatureModal';
import ApprovalTimeline, { getDCLifecycle } from './ApprovalTimeline';
import { getActiveCollaboratorGrant, formatRemainingTime } from '../utils/rbac';
import type { AppState, SignaturePayload, UserProfile } from '../types/hr';

interface CollaboratorPortalProps {
  user: UserProfile;
  state: AppState;
  onSignDCByEmployee: (dcId: string, employeeId: string, sig: SignaturePayload) => Promise<void>;
}

export default function CollaboratorPortal({
  user,
  state,
  onSignDCByEmployee,
}: CollaboratorPortalProps) {
  const [showSignModal, setShowSignModal] = useState(false);

  const activeGrant = getActiveCollaboratorGrant(
    state.temporaryAccess,
    user.email,
    user.uid,
    user.employeeId
  );
  const employee = state.employees.find(
    (e) =>
      (user.employeeId && e.id === user.employeeId) ||
      (activeGrant?.employeeId && e.id === activeGrant.employeeId) ||
      e.email.toLowerCase() === user.email.toLowerCase()
  );
  const assignedDC = activeGrant
    ? state.jobDescriptions.find((d) => d.id === activeGrant.dcId) ??
      (employee ? state.jobDescriptions.find((d) => d.positionId === employee.positionId) : undefined)
    : employee
      ? state.jobDescriptions.find((d) => d.positionId === employee.positionId)
      : user.positionId
        ? state.jobDescriptions.find((d) => d.positionId === user.positionId)
        : undefined;

  const existingSignature = assignedDC?.collaboratorSignatures.find(
    (s) =>
      s.email.toLowerCase() === user.email.toLowerCase() ||
      (employee && s.employeeId === employee.id) ||
      (activeGrant?.employeeId && s.employeeId === activeGrant.employeeId)
  );

  if (!activeGrant || !assignedDC) {
    return (
      <div className="mx-auto my-12 max-w-xl">
        <div className="rounded-xl border border-slate-200 bg-white px-8 py-11 text-center shadow-2xs">
          <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-800">
            <Lock size={26} />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Acceso Temporal No Habilitado o Vencido</h1>
          <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-600">
            Su perfil de Colaborador no posee navegación general por el sistema. Para visualizar y firmar digitalmente su Descripción de Cargo, Planificación, Compensación y Nómina debe habilitarle una ventana temporal activa.
          </p>
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            Usuario autenticado: <strong>{user.displayName}</strong> ({user.email})
          </div>
        </div>
      </div>
    );
  }

  const boxCls = 'overflow-hidden rounded-lg border border-slate-300 bg-white';
  const hdrCls = 'bg-[#1E3A8A] px-4 py-2 text-center text-xs font-bold uppercase tracking-wider text-white';

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck size={22} className="mt-0.5 shrink-0 text-[#6D28D9]" />
          <div>
            <div className="text-[15px] font-bold text-[#1E3A8A]">
              Portal Temporal de Lectura y Firma de Descripción de Cargo
            </div>
            <div className="mt-0.5 text-[13px] text-slate-700">
              Habilitado por <strong>{activeGrant.grantedBy}</strong> · Token{' '}
              <span className="tabular-nums font-semibold text-[#6D28D9]">{activeGrant.accessToken}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
            <Lock size={11} /> Solo lectura y firma
          </span>
          <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[#DDD6FE] bg-white px-3 py-1 text-xs font-semibold text-[#6D28D9]">
            <Clock size={12} /> {formatRemainingTime(activeGrant.expiresAt)}
          </span>
          {existingSignature ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#047857]">
              <CheckCircle2 size={12} /> DC Firmada Digitalmente
            </span>
          ) : (
            <button
              type="button"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#059669] px-4 text-xs font-semibold text-white transition hover:bg-[#047857]"
              onClick={() => setShowSignModal(true)}
            >
              <PenTool size={14} /> Firmar Descripción de Cargo
            </button>
          )}
        </div>
      </div>

      <ApprovalTimeline entityType="dc" {...getDCLifecycle(assignedDC)} compact />

      {existingSignature && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] px-4 py-3 text-[13px] text-[#047857]">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={20} className="text-[#059669]" />
            <div>
              <strong>Firma digital registrada el {new Date(existingSignature.signedAt).toLocaleString('es-VE')}.</strong>
              <div className="tabular-nums text-xs">
                Sello SGI: {existingSignature.hash} · CI: {existingSignature.ci}
              </div>
            </div>
          </div>
          {existingSignature.signatureDataUrl && (
            <img src={existingSignature.signatureDataUrl} alt="Su firma registrada" className="max-h-12 rounded border border-[#D1FAE5] bg-white object-contain p-1" />
          )}
        </div>
      )}

      <article className="overflow-hidden rounded-xl border border-slate-300 bg-white font-sans text-[13.5px] leading-relaxed text-slate-900 shadow-sm">
        <div className="grid grid-cols-1 border-b-2 border-[#1E3A8A] md:grid-cols-[200px_1fr_210px]">
          <div className="flex items-center justify-center border-b border-slate-200 p-4 md:border-r md:border-b-0">
            <LaSanteLogo height={30} showSubtitle={false} />
          </div>
          <div className="flex flex-col items-center justify-center border-b border-slate-200 p-4 text-center md:border-r md:border-b-0">
            <div className="text-[15px] font-bold text-[#1E3A8A]">DESCRIPCIÓN DE CARGOS</div>
            <div className="mt-1 text-[13.5px] font-semibold text-slate-900">{assignedDC.title}</div>
            <div className="mt-0.5 text-[11px] text-slate-500">Laboratorios La Santé C.A. · P-G-GH-015 v.4</div>
          </div>
          <div className="tabular-nums flex flex-col justify-center gap-0.5 bg-[#EFF6FF]/50 p-3.5 text-xs">
            <div><strong>Formato:</strong> {assignedDC.formatCode ?? 'E-G-GH-015#1 v.1'}</div>
            <div><strong>Código:</strong> <span className="font-semibold text-[#1E3A8A]">{assignedDC.sgiCode}</span></div>
            <div><strong>Versión:</strong> {assignedDC.version}</div>
            <div><strong>Aprobado:</strong> {assignedDC.validatedAt ?? '—'}</div>
          </div>
        </div>

        <div className="flex flex-col gap-5 p-6">
          <section className={boxCls}>
            <div className={hdrCls}>1. Identificación del Cargo</div>
            <div className="grid grid-cols-1 gap-3 bg-[#EFF6FF]/20 p-4 text-[13.5px] md:grid-cols-2">
              <div><span className="block text-xs text-slate-500">Unidad</span><strong>{assignedDC.gerenciaName}</strong></div>
              <div><span className="block text-xs text-slate-500">Código DC</span><strong className="tabular-nums text-[#1E3A8A]">{assignedDC.sgiCode}</strong></div>
              <div><span className="block text-xs text-slate-500">Localización</span><strong>{assignedDC.sede}</strong></div>
              <div><span className="block text-xs text-slate-500">Reporta a</span><strong>{assignedDC.reportsTo}</strong></div>
            </div>
          </section>

          <section className={boxCls}>
            <div className={hdrCls}>2. Propósito General</div>
            <p className="p-4 text-[13.5px] leading-relaxed text-slate-900">{assignedDC.purpose}</p>
          </section>

          <section className={boxCls}>
            <div className={hdrCls}>3. Finalidades</div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-[#DBEAFE] bg-[#EFF6FF]/55 text-center text-[11.5px] font-bold uppercase text-[#1E3A8A]">
                    <th className="w-[54%] border-r border-slate-200 px-3 py-2.5">ACCIÓN Y FUNCIÓN (¿Qué Hace?)</th>
                    <th className="w-[46%] px-3 py-2.5">RESULTADO (¿Para Qué Lo Hace?)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {assignedDC.finalidades.map((f, i) => (
                    <tr key={i}>
                      <td className="border-r border-slate-200 p-3">{f.accionFuncion}</td>
                      <td className="p-3 text-slate-700">{f.resultado}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={boxCls}>
            <div className={hdrCls}>4. Naturaleza y Alcance</div>
            <div className="flex flex-col gap-2.5 p-4 text-[13.5px] text-slate-800">
              <div><strong className="text-[#1E3A8A]">4.1 Entorno:</strong> {assignedDC.naturalezaAlcance.entorno}</div>
              <div><strong className="text-[#1E3A8A]">4.2 Actividades:</strong> {assignedDC.naturalezaAlcance.actividades}</div>
              <div><strong className="text-[#1E3A8A]">4.3 Autoridad y Autonomía:</strong> {assignedDC.naturalezaAlcance.autoridadAutonomia}</div>
              <div><strong className="text-[#1E3A8A]">4.4 Dimensión:</strong> {assignedDC.naturalezaAlcance.dimension}</div>
              <div><strong className="text-[#1E3A8A]">4.5 Organización:</strong> {assignedDC.naturalezaAlcance.organizacion}</div>
              <div><strong className="text-[#1E3A8A]">4.6 Otros Roles:</strong> {assignedDC.naturalezaAlcance.otrosRoles}</div>
            </div>
          </section>

          <section className={boxCls}>
            <div className={hdrCls}>5. Relaciones</div>
            <div className="grid grid-cols-1 gap-3 p-4 text-[13.5px] text-slate-800 md:grid-cols-2">
              <div><strong className="text-[#1E3A8A]">5.1 Internas:</strong> {assignedDC.relaciones.internas}</div>
              <div><strong className="text-[#1E3A8A]">5.2 Externas:</strong> {assignedDC.relaciones.externas}</div>
            </div>
          </section>

          <section className={boxCls}>
            <div className={hdrCls}>6. Perfil del Cargo</div>
            <div className="grid grid-cols-1 gap-3 p-4 text-[13.5px] text-slate-800 md:grid-cols-2">
              <div><strong className="text-[#1E3A8A]">6.1 Nivel Educativo:</strong> {assignedDC.perfil.nivelEducativo}</div>
              <div><strong className="text-[#1E3A8A]">6.2 Experiencia:</strong> {assignedDC.perfil.experiencia}</div>
              <div><strong className="text-[#1E3A8A]">6.3 Conocimientos:</strong> {assignedDC.perfil.conocimientos}</div>
              <div><strong className="text-[#1E3A8A]">6.4 Habilidades:</strong> {assignedDC.perfil.habilidades}</div>
            </div>
          </section>

          {!existingSignature && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D1FAE5] bg-[#ECFDF5] p-5">
              <div className="flex items-center gap-3">
                <FileText size={20} className="text-[#047857]" />
                <div>
                  <div className="font-bold text-[#047857]">Aceptación en Recuadro "Ocupante" (E-G-GH-015#1)</div>
                  <div className="text-xs text-slate-600">
                    Estampe su firma digital para dejar constancia en el Sistema de Gestión de la Información.
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#059669] px-4 text-xs font-semibold text-white transition hover:bg-[#047857]"
                onClick={() => setShowSignModal(true)}
              >
                <PenTool size={14} /> Firmar Descripción de Cargo
              </button>
            </div>
          )}
        </div>
      </article>

      <SignatureModal
        isOpen={showSignModal}
        onClose={() => setShowSignModal(false)}
        title={`Aceptación de Ocupante — ${assignedDC.sgiCode}`}
        subtitle={`${assignedDC.title} (${assignedDC.version}) · CI: ${user.ci ?? employee?.ci ?? '—'}`}
        signerName={user.displayName}
        signerRole={user.title}
        attestationText="Declaro haber leído y comprendido íntegramente mi Descripción de Cargo oficial (E-G-GH-015#1 v.1) de Laboratorios La Santé C.A."
        onConfirm={async (sigPayload) => {
          const targetEmployeeId = employee?.id ?? activeGrant.employeeId ?? user.employeeId ?? user.uid;
          await onSignDCByEmployee(assignedDC.id, targetEmployeeId, sigPayload);
        }}
      />
    </div>
  );
}
