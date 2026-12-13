import React from 'react';
import { Database, ShieldCheck, RefreshCw, Cloud, CheckCircle2, FileCode2 } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase/config';

interface FirebaseConfigModuleProps {
  onResetDemoData: () => void;
}

export default function FirebaseConfigModule({ onResetDemoData }: FirebaseConfigModuleProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            Arquitectura Firebase (TypeScript SDK) y Seguridad RBAC
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Estado de integración con Firebase Authentication, Cloud Firestore, Firebase Storage y reglas de seguridad.
          </p>
        </div>
        {!isFirebaseConfigured && (
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-xs font-semibold text-red-800 hover:bg-red-50"
            onClick={onResetDemoData}
          >
            <RefreshCw size={14} /> Restablecer Datos de Demostración
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-2 flex items-center gap-2 font-bold text-slate-900">
            <Cloud size={18} className="text-[#0F4C81]" /> Firebase Authentication
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            Inicio de sesión por correo/contraseña, validación de sesión por rol en Firestore y recuperación/verificación de contraseña por correo.
          </p>
          <div className="mt-3">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                isFirebaseConfigured
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-blue-200 bg-blue-50 text-blue-800'
              }`}
            >
              {isFirebaseConfigured ? 'Conectado a Producción' : 'Activo en Modo Demo Local'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-2 flex items-center gap-2 font-bold text-slate-900">
            <Database size={18} className="text-[#0D9488]" /> Cloud Firestore
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            Colecciones tipadas: <code className="rounded bg-slate-100 px-1">users</code>, <code className="rounded bg-slate-100 px-1">gerencias</code>, <code className="rounded bg-slate-100 px-1">positions</code>, <code className="rounded bg-slate-100 px-1">employees</code>, <code className="rounded bg-slate-100 px-1">jobDescriptions</code>, <code className="rounded bg-slate-100 px-1">temporaryAccess</code>, <code className="rounded bg-slate-100 px-1">orgChartHistory</code>, <code className="rounded bg-slate-100 px-1">dcHistory</code>, <code className="rounded bg-slate-100 px-1">auditLogs</code>.
          </p>
          <div className="mt-3">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 size={12} /> firestore.rules incluidas
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-2 flex items-center gap-2 font-bold text-slate-900">
            <ShieldCheck size={18} className="text-[#0F4C81]" /> Firebase Storage
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            Almacenamiento directo de firmas digitales PNG con sello temporal, formatos oficiales y cargas de BD, con bloqueo de descargas para Auditores.
          </p>
          <div className="mt-3">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 size={12} /> storage.rules incluidas
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
          <FileCode2 size={17} className="text-[#0F4C81]" /> Guía rápida para conectar su proyecto Firebase productivo
        </div>
        <ol className="list-decimal space-y-2 pl-5 text-[13.5px] text-slate-700">
          <li>Cree un proyecto en <strong>Firebase Console</strong> y habilite <em>Authentication (Email/Password)</em>, <em>Cloud Firestore</em> y <em>Firebase Storage</em>.</li>
          <li>Copie <code className="rounded bg-slate-100 px-1">.env.example</code> como <code className="rounded bg-slate-100 px-1">.env</code> en la raíz del proyecto e ingrese sus variables <code className="rounded bg-slate-100 px-1">VITE_FIREBASE_*</code>.</li>
          <li>Despliegue las reglas de seguridad RBAC incluidas en <code className="rounded bg-slate-100 px-1">firestore.rules</code> y <code className="rounded bg-slate-100 px-1">storage.rules</code> mediante <code className="rounded bg-slate-100 px-1">firebase deploy --only firestore:rules,storage</code>.</li>
          <li>Opcionalmente configure <code className="rounded bg-slate-100 px-1">VITE_GEMINI_API_KEY</code> para complementar el motor farmacéutico local con generación vía Gemini.</li>
        </ol>
      </div>
    </div>
  );
}
