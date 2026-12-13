import React from 'react';
import { Check, Clock, FileEdit, ShieldCheck, ArrowRight } from 'lucide-react';
import type { Gerencia, JobDescription } from '../types/hr';

interface StepInfo {
  step: 1 | 2 | 3;
  title: string;
  subtitle: string;
}

const STEPS: StepInfo[] = [
  { step: 1, title: 'Elaboración / Actualización', subtitle: 'Redacción y ajustes SGI' },
  { step: 2, title: 'Solicitud de validación / En revisión', subtitle: 'Revisión y firma gerencial' },
  { step: 3, title: 'Aprobación final / Vigente', subtitle: 'Publicación oficial y firmas' },
];

export interface ApprovalTimelineProps {
  entityType: 'dc' | 'org';
  currentStep: 1 | 2 | 3;
  isCompleted: boolean;
  isObsolete?: boolean;
  statusLabel: string;
  nextActionText: string;
  compact?: boolean;
}

export function getDCLifecycle(dc: JobDescription): Omit<ApprovalTimelineProps, 'entityType' | 'compact'> {
  const s = (dc.status || '').toLowerCase();
  if (s.includes('obsolet')) {
    return {
      currentStep: 3,
      isCompleted: true,
      isObsolete: true,
      statusLabel: dc.status,
      nextActionText: 'Documento sellado como OBSOLETO (resguardado en repositorio histórico P-G-GH-015).',
    };
  }
  if (s.includes('vigente')) {
    return {
      currentStep: 3,
      isCompleted: true,
      statusLabel: dc.status,
      nextActionText: 'Versión oficial aprobada y vigente en el Sistema de Gestión de la Información.',
    };
  }
  if (s.includes('firma colaborador')) {
    return {
      currentStep: 3,
      isCompleted: false,
      statusLabel: dc.status,
      nextActionText: 'Siguiente acción: recopilar firma digital del ocupante para cerrar vigencia completa.',
    };
  }
  if (s.includes('pendiente validaci')) {
    return {
      currentStep: 2,
      isCompleted: false,
      statusLabel: dc.status,
      nextActionText: 'Siguiente acción: revisión y firma "Revisado y Aprobado por" del Gerente de Área.',
    };
  }
  return {
    currentStep: 1,
    isCompleted: false,
    statusLabel: dc.status,
    nextActionText: 'Siguiente acción: completar los 6 apartados oficiales y enviar a validación gerencial.',
  };
}

export function getOrgLifecycle(gerencia: Gerencia): Omit<ApprovalTimelineProps, 'entityType' | 'compact'> {
  const s = (gerencia.status || '').toLowerCase();
  if (s.includes('vigente')) {
    return {
      currentStep: 3,
      isCompleted: true,
      statusLabel: gerencia.status,
      nextActionText: 'Organigrama oficializado y vigente conforme a P-G-GH-013 v.3.',
    };
  }
  if (gerencia.managerValidation.validated || s.includes('revisado')) {
    return {
      currentStep: 3,
      isCompleted: false,
      statusLabel: gerencia.status,
      nextActionText: 'Siguiente acción: Gestión Humana aprueba y publica esta versión como vigente.',
    };
  }
  if (s.includes('pendiente') || s.includes('revisi')) {
    return {
      currentStep: 2,
      isCompleted: false,
      statusLabel: gerencia.status,
      nextActionText: 'Siguiente acción: el Gerente de Área debe revisar la estructura y estampar su firma.',
    };
  }
  return {
    currentStep: 1,
    isCompleted: false,
    statusLabel: gerencia.status,
    nextActionText: 'Siguiente acción: ajustar estructura y enviar a revisión gerencial.',
  };
}

export default function ApprovalTimeline({
  entityType,
  currentStep,
  isCompleted,
  isObsolete = false,
  statusLabel,
  nextActionText,
  compact = false,
}: ApprovalTimelineProps) {
  return (
    <div
      className={`no-print rounded-xl border border-[#DBEAFE] bg-white shadow-2xs ${
        compact ? 'px-4 py-3' : 'px-5 py-4'
      }`}
      aria-label={`Línea de tiempo de aprobación de ${entityType === 'dc' ? 'Descripción de Cargo' : 'Organigrama'}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E3A8A]">
          <ShieldCheck size={14} className="text-[#6D28D9]" />
          <span>Flujo de Aprobación {entityType === 'dc' ? 'DC (P-G-GH-015)' : 'Organigrama (P-G-GH-013)'}</span>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
            isObsolete
              ? 'border-slate-300 bg-slate-100 text-slate-700'
              : isCompleted
                ? 'border-[#D1FAE5] bg-[#ECFDF5] text-[#047857]'
                : currentStep === 2
                  ? 'border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]'
                  : 'border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]'
          }`}
        >
          {isCompleted ? <Check size={11} /> : <Clock size={11} />}
          {statusLabel}
        </span>
      </div>

      {/* Stepper visual de 3 etapas */}
      <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {STEPS.map((st) => {
          const done = isCompleted ? true : st.step < currentStep;
          const active = !isCompleted && st.step === currentStep;
          const StepIcon = st.step === 1 ? FileEdit : st.step === 2 ? Clock : ShieldCheck;

          return (
            <li
              key={st.step}
              className={`relative flex items-center gap-3 rounded-lg border px-3.5 py-2.5 transition ${
                done
                  ? 'border-[#D1FAE5] bg-[#ECFDF5]/80'
                  : active
                    ? 'border-[#DDD6FE] bg-[#F5F3FF] ring-2 ring-[#6D28D9]/15'
                    : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  done
                    ? 'bg-[#059669] text-white'
                    : active
                      ? 'bg-[#6D28D9] text-white'
                      : 'border border-slate-300 bg-white text-slate-500'
                }`}
              >
                {done ? <Check size={14} /> : <StepIcon size={13} />}
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className={`text-[12px] font-bold leading-snug ${
                    done ? 'text-[#047857]' : active ? 'text-[#6D28D9]' : 'text-slate-600'
                  }`}
                >
                  {st.step}. {st.title}
                </div>
                <div className="truncate text-[11px] text-slate-500">{st.subtitle}</div>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Próxima acción clara */}
      <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#EFF6FF] bg-[#F8FAFC] px-3 py-2 text-xs text-slate-700">
        <ArrowRight size={13} className="shrink-0 text-[#6D28D9]" />
        <span>{nextActionText}</span>
      </div>
    </div>
  );
}
