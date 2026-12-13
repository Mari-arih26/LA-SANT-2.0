import React, { useState } from 'react';
import { Lock, Mail, ArrowRight, KeyRound, ShieldCheck, CheckCircle2, AlertCircle, Database } from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import { DEMO_USERS } from '../data/seedData';
import { ROLE_META } from '../utils/rbac';
import { isFirebaseConfigured } from '../firebase/config';
import { loginWithEmail, requestPasswordReset } from '../services/dataStore';
import type { DemoUserCredential, UserProfile } from '../types/hr';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [view, setView] = useState<'login' | 'reset'>('login');
  const [email, setEmail] = useState('planificacion.gh@lasante.com.ve');
  const [password, setPassword] = useState('LaSante2026!');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      const user = await loginWithEmail(email, password);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      const res = await requestPasswordReset(email);
      setInfoMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible procesar la solicitud.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoUser = (u: DemoUserCredential) => {
    setEmail(u.email);
    setPassword(u.password);
    setView('login');
    setError('');
    setInfoMessage(`Credenciales de prueba cargadas para ${ROLE_META[u.role].shortLabel}.`);
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F8FAFC] lg:grid-cols-[1.05fr_1fr]">
      {/* Panel institucional izquierdo */}
      <section className="hidden flex-col justify-between bg-[#1E3A8A] p-12 text-white lg:flex">
        <div>
          <LaSanteLogo inverted />
          <div className="mt-12 max-w-md">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-3 py-1 text-xs font-semibold tracking-wide">
              <ShieldCheck size={14} /> Sistema de Gestión de la Información (SGI)
            </span>
            <h1 className="mt-5 text-[32px] font-bold leading-tight tracking-tight">
              Gobierno digital de Organigramas y Descripciones de Cargo
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-white/85">
              Plataforma corporativa de Gestión Humana para Laboratorios La Santé C.A. (Caracas, Venezuela y sedes regionales). Centraliza organigramas P-G-GH-013, Descripciones de Cargo E-G-GH-015#1, firmas digitales trazables, asistencia IA y auditoría SGC/BPM.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="rounded-full bg-[#7C3AED]/35 px-3 py-1 text-xs font-semibold text-white">Asistencia IA SGI</span>
              <span className="rounded-full bg-[#059669]/35 px-3 py-1 text-xs font-semibold text-white">Validación y Firmas</span>
              <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-white">Esquemas SVG / PNG / PDF</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-white/15 pt-6">
          <div>
            <div className="text-xs text-white/70">Arquitectura Cloud</div>
            <div className="mt-1 text-sm font-semibold">Firebase Auth · Firestore · Storage</div>
          </div>
          <div>
            <div className="text-xs text-white/70">Cumplimiento Farmacéutico</div>
            <div className="mt-1 text-sm font-semibold">P-G-GH-013 · P-G-GH-015 · ISO 9001</div>
          </div>
        </div>
      </section>

      {/* Formulario de acceso */}
      <section className="flex items-center justify-center p-6 sm:p-9">
        <div className="w-full max-w-[470px] rounded-xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-2">
            <LaSanteLogo />
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${
                isFirebaseConfigured
                  ? 'border-[#D1FAE5] bg-[#ECFDF5] text-[#047857]'
                  : 'border-[#DBEAFE] bg-[#EFF6FF] text-[#1E3A8A]'
              }`}
            >
              <Database size={12} /> {isFirebaseConfigured ? 'Firebase Cloud' : 'Demo Local Persistente'}
            </span>
          </div>

          {view === 'login' ? (
            <>
              <h2 className="text-lg font-bold text-[#1E3A8A]">Inicio de sesión corporativo</h2>
              <p className="mt-1 mb-5 text-[13px] text-slate-600">
                Ingrese con su correo electrónico institucional para acceder a su portal asignado por rol.
              </p>

              {error && (
                <div className="mb-3.5 flex items-start gap-2 rounded-lg border border-red-200 bg-[#FEE2E2] px-3.5 py-2.5 text-[13px] text-[#B91C1C]">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              {infoMessage && (
                <div className="mb-3.5 flex items-start gap-2 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] px-3.5 py-2.5 text-[13px] text-[#047857]">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                  <span>{infoMessage}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-800" htmlFor="login-email">
                    Correo electrónico corporativo
                  </label>
                  <div className="relative">
                    <Mail size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-email"
                      type="email"
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="usuario@lasante.com.ve"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-800" htmlFor="login-password">
                      Contraseña
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setView('reset');
                        setError('');
                        setInfoMessage('');
                      }}
                      className="text-xs font-semibold text-[#6D28D9] hover:underline"
                    >
                      ¿Olvidó su contraseña?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-password"
                      type="password"
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-1 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 text-sm font-semibold text-white transition hover:bg-[#1E3A8A] disabled:opacity-50"
                >
                  {loading ? 'Validando sesión y permisos...' : 'Ingresar al Portal'}
                  <ArrowRight size={16} />
                </button>
              </form>
            </>
          ) : (
            <>
              <h2 className="text-lg font-bold text-[#1E3A8A]">Recuperación y verificación de acceso</h2>
              <p className="mt-1 mb-5 text-[13px] text-slate-600">
                Enviaremos un enlace seguro vía Firebase Authentication a su correo corporativo registrado.
              </p>
              {error && (
                <div className="mb-3.5 flex items-start gap-2 rounded-lg border border-red-200 bg-[#FEE2E2] px-3.5 py-2.5 text-[13px] text-[#B91C1C]">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" /> <span>{error}</span>
                </div>
              )}
              {infoMessage && (
                <div className="mb-3.5 flex items-start gap-2 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] px-3.5 py-2.5 text-[13px] text-[#047857]">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> <span>{infoMessage}</span>
                </div>
              )}
              <form onSubmit={handleReset} className="flex flex-col gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-800" htmlFor="reset-email">
                    Correo electrónico institucional
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 text-sm font-semibold text-white transition hover:bg-[#1E3A8A] disabled:opacity-50"
                >
                  <KeyRound size={15} /> {loading ? 'Enviando enlace...' : 'Enviar correo de recuperación'}
                </button>
                <button
                  type="button"
                  className="inline-flex h-9 w-full items-center justify-center rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
                  onClick={() => {
                    setView('login');
                    setError('');
                    setInfoMessage('');
                  }}
                >
                  Volver al inicio de sesión
                </button>
              </form>
            </>
          )}

          {!isFirebaseConfigured && (
            <div className="mt-5 border-t border-slate-200 pt-4">
              <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Perfiles de prueba rápida (5 Portales RBAC)
              </div>
              <div className="flex flex-col gap-1.5">
                {DEMO_USERS.map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => fillDemoUser(u)}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-left transition ${
                      email === u.email
                        ? 'border-[#DDD6FE] bg-[#F5F3FF]'
                        : 'border-slate-200 bg-slate-50 hover:border-[#DBEAFE] hover:bg-[#EFF6FF]/60'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-900">
                        {ROLE_META[u.role].shortLabel}
                      </div>
                      <div className="text-[11px] text-slate-500">{u.email}</div>
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${ROLE_META[u.role].badgeClass}`}>
                      Seleccionar
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
