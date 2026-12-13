import React, { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Database,
  Cloud,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import { DEMO_USERS } from '../data/seedData';
import { ROLE_META } from '../utils/rbac';
import { firebaseConfig, isFirebaseConfigured } from '../firebase/config';
import { loginDemoPersona, loginWithGoogle } from '../services/dataStore';
import type { DemoUserCredential, SessionMode, UserProfile } from '../types/hr';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile, mode: SessionMode) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const handleGoogleLogin = async () => {
    setError('');
    setInfoMessage('');
    setLoadingGoogle(true);
    try {
      const user = await loginWithGoogle();
      onAuthenticated(user, 'firebase');
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'No fue posible iniciar sesión con Google.';
      if (rawMsg.includes('popup-closed-by-user') || rawMsg.includes('cancelled-popup-request')) {
        setError('La ventana de inicio de sesión de Google fue cerrada antes de completar la autenticación.');
      } else {
        setError(rawMsg);
      }
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleDemoEnter = (u: DemoUserCredential) => {
    setError('');
    setInfoMessage('');
    try {
      const user = loginDemoPersona(u.email);
      onAuthenticated(user, 'demo');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible iniciar el modo demostración.');
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F8FAFC] lg:grid-cols-[1.05fr_1fr]">
      {/* Panel institucional izquierdo */}
      <section className="hidden flex-col justify-between bg-[#0F4C81] p-12 text-white lg:flex">
        <div>
          <LaSanteLogo inverted />
          <div className="mt-12 max-w-md">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold tracking-wide">
              <ShieldCheck size={14} /> Sistema de Gestión de la Información (SGI)
            </span>
            <h1 className="mt-5 text-[32px] font-bold leading-tight tracking-tight">
              Gobierno digital de Organigramas y Descripciones de Cargo
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-white/85">
              Plataforma corporativa de Gestión Humana para Laboratorios La Santé C.A. (Caracas, Venezuela y sedes regionales). Centraliza organigramas P-G-GH-013, Descripciones de Cargo E-G-GH-015#1, firmas digitales trazables, asistencia IA y auditoría SGC/BPM.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-white/15 pt-6">
          <div>
            <div className="text-xs text-white/70">Arquitectura Cloud</div>
            <div className="mt-1 text-sm font-semibold">Firebase Auth · Cloud Firestore</div>
          </div>
          <div>
            <div className="text-xs text-white/70">Cumplimiento Farmacéutico</div>
            <div className="mt-1 text-sm font-semibold">P-G-GH-013 · P-G-GH-015 · ISO 9001</div>
          </div>
        </div>
      </section>

      {/* Formulario de acceso */}
      <section className="flex items-center justify-center p-6 sm:p-9">
        <div className="w-full max-w-[490px] rounded-xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-2">
            <LaSanteLogo />
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${
                isFirebaseConfigured
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-blue-200 bg-blue-50 text-blue-800'
              }`}
            >
              <Database size={12} /> {isFirebaseConfigured ? 'Firebase Cloud Activo' : 'Demo Local'}
            </span>
          </div>

          <h2 className="text-lg font-bold text-slate-900">Acceso Corporativo SGI</h2>
          <p className="mt-1 mb-5 text-[13px] text-slate-600">
            Inicie sesión con su cuenta de Google verificada para sincronizar organigramas, Descripciones de Cargo y auditoría en Cloud Firestore.
          </p>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {infoMessage && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              <span>{infoMessage}</span>
            </div>
          )}

          {isFirebaseConfigured && (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
                  <Cloud size={14} className="text-emerald-700" /> Proyecto: {firebaseConfig.projectId}
                </span>
                <span className="font-medium text-emerald-700">Firestore + Auth</span>
              </div>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loadingGoogle}
                className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg bg-[#0F4C81] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B3A63] disabled:opacity-60"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#ffffff"
                    d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.94 2.29-2 2.99v2.48h3.24c1.9-1.75 2.99-4.33 2.99-7.4 0-.34-.03-.67-.09-.99z"
                  />
                  <path
                    fill="#E2E8F0"
                    d="M12.17 22c2.7 0 4.97-.9 6.63-2.43l-3.24-2.48c-.9.6-2.05.96-3.39.96-2.6 0-4.8-1.76-5.59-4.12H3.24v2.57A10 10 0 0 0 12.17 22z"
                  />
                  <path
                    fill="#CBD5E1"
                    d="M6.58 13.93A6 6 0 0 1 6.26 12c0-.67.12-1.32.32-1.93V7.5H3.24A10 10 0 0 0 2.17 12c0 1.61.39 3.13 1.07 4.5l3.34-2.57z"
                  />
                  <path
                    fill="#ffffff"
                    d="M12.17 5.95c1.47 0 2.79.51 3.83 1.5l2.87-2.87C17.13 2.96 14.87 2 12.17 2a10 10 0 0 0-8.93 5.5l3.34 2.57c.79-2.36 2.99-4.12 5.59-4.12z"
                  />
                </svg>
                {loadingGoogle ? 'Autenticando con Google...' : 'Iniciar sesión con Google (Firebase Cloud)'}
              </button>
              <p className="mt-2.5 text-[11.5px] leading-relaxed text-slate-600">
                Sus registros, organigramas, firmas digitales y bitácora de auditoría se persisten de forma segura en Cloud Firestore bajo reglas RBAC.
              </p>
            </div>
          )}

          <div className="mt-5 border-t border-slate-200 pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Sparkles size={12} className="text-[#0F4C81]" /> Exploración rápida local (5 Portales Demo)
              </span>
              <span className="text-[11px] text-slate-400">Sin escritura en nube</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {DEMO_USERS.map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => handleDemoEnter(u)}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-[#0F4C81] hover:bg-blue-50/60"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-xs font-semibold text-slate-900">
                      {ROLE_META[u.role].shortLabel}
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      {u.displayName} · {u.email}
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    Entrar <ArrowRight size={11} />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
