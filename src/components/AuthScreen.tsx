import React, { useState } from 'react';
import {
  Lock,
  Mail,
  ArrowRight,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowLeft,
  Loader2,
  Network,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import { DEMO_USERS } from '../data/seedData';
import { isFirebaseConfigured } from '../firebase/config';
import { loginWithEmail, requestPasswordReset } from '../services/dataStore';
import type { UserProfile } from '../types/hr';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile) => void;
  sessionNotice?: string | null;
}

export default function AuthScreen({ onAuthenticated, sessionNotice }: AuthScreenProps) {
  const [email, setEmail] = useState(() => (isFirebaseConfigured ? '' : 'planificacion.gh@lasante.com.ve'));
  const [password, setPassword] = useState(() => (isFirebaseConfigured ? '' : 'LaSante2026!'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Modal limpio de recuperación de contraseña (Firebase Auth sendPasswordResetEmail)
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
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

  const openResetModal = () => {
    setResetEmail(email.trim());
    setResetError('');
    setResetSuccess('');
    setResetModalOpen(true);
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');
    setResetLoading(true);
    try {
      const res = await requestPasswordReset(resetEmail);
      setResetSuccess(res.message);
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'No fue posible enviar el correo de recuperación.');
    } finally {
      setResetLoading(false);
    }
  };

  const adminDemo = DEMO_USERS.find((u) => u.role === 'admin_planificacion');

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F6F8FC] lg:grid-cols-[1.08fr_1fr]">
      {/* Panel institucional arquitectónico con acentos semánticos azul, lila y verde */}
      <section className="ls-login-canvas relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <div className="ls-login-grid pointer-events-none absolute inset-0 opacity-70" />

        <div className="relative z-10">
          <div className="ls-stagger-1">
            <LaSanteLogo inverted height={32} />
          </div>

          <div className="ls-stagger-2 mt-14 max-w-lg">
            <h1 className="text-[34px] font-bold leading-[1.16] tracking-[-0.03em] text-white">
              Gestión Humana y Control Documental SGI
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-300">
              Plataforma corporativa de Laboratorios La Santé C.A. para estructurar organigramas, Descripciones de Cargo, Objetivos SMART, firmas digitales y auditorías SGC en un solo entorno trazable.
            </p>
          </div>

          {/* Pilares cromáticos discretos: Azul (Estructura), Lila (Inteligencia), Verde (Validación) */}
          <div className="ls-stagger-3 mt-10 grid max-w-lg grid-cols-1 gap-3">
            <div className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 backdrop-blur-xs">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/20 text-blue-200">
                <Network size={17} />
              </div>
              <div>
                <div className="text-[13.5px] font-semibold text-white">
                  Estructura organizativa y organigramas
                </div>
                <div className="mt-0.5 text-[12.5px] text-slate-300/90">
                  Control de versiones por gerencia bajo P-G-GH-013 y exportación gráfica horizontal.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 backdrop-blur-xs">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/20 text-violet-200">
                <Sparkles size={17} />
              </div>
              <div>
                <div className="text-[13.5px] font-semibold text-white">
                  Sincronización de nómina IA y Objetivos SMART
                </div>
                <div className="mt-0.5 text-[12.5px] text-slate-300/90">
                  Cobertura automática de vacantes, redacción asistida de DC y evaluación de desempeño.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 backdrop-blur-xs">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-200">
                <ShieldCheck size={17} />
              </div>
              <div>
                <div className="text-[13.5px] font-semibold text-white">
                  Firmas digitales y trazabilidad de auditoría SGC
                </div>
                <div className="mt-0.5 text-[12.5px] text-slate-300/90">
                  Accesos temporales con vigencia controlada, informes de auditoría y mensajería interna.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="ls-stagger-4 relative z-10 grid grid-cols-2 gap-6 border-t border-white/10 pt-6 text-[13px]">
          <div>
            <div className="text-slate-400">Plataforma</div>
            <div className="mt-1 font-semibold text-white">LA-SANT-2.0 · Caracas, Venezuela</div>
          </div>
          <div>
            <div className="text-slate-400">Normativa vigente</div>
            <div className="mt-1 font-semibold text-white">P-G-GH-013 · P-G-GH-015 · ISO 9001</div>
          </div>
        </div>
      </section>

      {/* Panel de acceso limpio con entrada animada */}
      <section className="flex items-center justify-center p-5 sm:p-8">
        <div className="ls-card ls-enter-gentle w-full max-w-[448px] p-7 sm:p-9">
          <div className="ls-stagger-1 mb-7 flex items-center justify-between gap-3 border-b border-slate-100 pb-5">
            <LaSanteLogo height={30} showSubtitle />
            <span className="tabular-nums rounded-full border border-blue-200/80 bg-blue-500/10 px-2.5 py-1 text-[11.5px] font-semibold text-[#1E3A8A]">
              LA-SANT-2.0
            </span>
          </div>

          <div className="ls-stagger-2">
            <h2 className="text-[21px] font-bold tracking-[-0.02em] text-slate-900">
              Inicio de sesión
            </h2>
            <p className="mt-1 mb-6 text-[13.5px] text-slate-600">
              Ingrese con su correo electrónico corporativo y contraseña para acceder a su portal.
            </p>
          </div>

          {sessionNotice && (
            <div className="ls-enter-up mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-500/10 px-3.5 py-3 text-[13px] text-[#B45309]">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{sessionNotice}</span>
            </div>
          )}

          {error && (
            <div className="ls-enter-up mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-500/10 px-3.5 py-3 text-[13px] text-[#B91C1C]">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="ls-stagger-3 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium text-slate-800" htmlFor="login-email">
                Correo electrónico
              </label>
              <div className="relative">
                <Mail size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  className="h-10.5 w-full rounded-xl border border-slate-300/90 bg-[#F8FAFD] pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:bg-white focus:ring-3 focus:ring-blue-500/15 focus:outline-none"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@lasante.com.ve"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[13px] font-medium text-slate-800" htmlFor="login-password">
                  Contraseña
                </label>
                <button
                  type="button"
                  onClick={openResetModal}
                  className="text-[13px] font-medium text-[#2563EB] transition-colors hover:text-[#1E3A8A] hover:underline"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
              <div className="relative">
                <Lock size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="h-10.5 w-full rounded-xl border border-slate-300/90 bg-[#F8FAFD] pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:bg-white focus:ring-3 focus:ring-blue-500/15 focus:outline-none"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingrese su contraseña"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="ls-btn mt-1 inline-flex h-10.5 w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#172554] hover:shadow disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="ls-spin" />
                  <span>Verificando acceso...</span>
                </>
              ) : (
                <>
                  <span>Ingresar al portal</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          {!isFirebaseConfigured && adminDemo && (
            <div className="ls-stagger-4 mt-6 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  setEmail(adminDemo.email);
                  setPassword(adminDemo.password);
                  setError('');
                }}
                className="ls-btn flex w-full items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFD] px-3.5 py-2.5 text-left hover:border-blue-200 hover:bg-blue-500/5"
              >
                <div>
                  <div className="text-[13px] font-semibold text-slate-800">
                    Acceso Administrador local
                  </div>
                  <div className="text-xs text-slate-500">{adminDemo.email}</div>
                </div>
                <span className="rounded-lg bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-[#1E3A8A]">
                  Cargar
                </span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Modal de Recuperación de Contraseña (Firebase Auth) */}
      {resetModalOpen && (
        <div
          className="ls-modal-backdrop fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
          onClick={() => setResetModalOpen(false)}
        >
          <div
            className="ls-modal ls-modal-panel w-full max-w-[440px] rounded-2xl border border-slate-200/90 bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-[#1E3A8A]">
                  <KeyRound size={18} />
                </div>
                <div>
                  <h3 id="reset-modal-title" className="text-[17px] font-bold text-slate-900">
                    Recuperar contraseña
                  </h3>
                  <p className="mt-1 text-[13px] text-slate-600">
                    Ingrese su correo electrónico registrado y le enviaremos un enlace seguro para crear una nueva contraseña.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="ls-btn rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Cerrar ventana"
              >
                <X size={18} />
              </button>
            </div>

            {resetError && (
              <div className="ls-enter-up mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-500/10 px-3.5 py-2.5 text-[13px] text-[#B91C1C]">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{resetError}</span>
              </div>
            )}

            {resetSuccess && (
              <div className="ls-enter-up mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-500/10 px-3.5 py-3 text-[13px] text-[#047857]">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                <span>{resetSuccess}</span>
              </div>
            )}

            <form onSubmit={handlePasswordReset} className="mt-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-slate-800" htmlFor="reset-email-input">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reset-email-input"
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="usuario@lasante.com.ve"
                    className="h-10.5 w-full rounded-xl border border-slate-300/90 bg-[#F8FAFD] pr-3.5 pl-10 text-sm text-slate-900 transition-colors focus:border-[#2563EB] focus:bg-white focus:ring-3 focus:ring-blue-500/15 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResetModalOpen(false)}
                  className="ls-btn inline-flex h-9.5 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft size={14} /> Volver
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="ls-btn inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-4 text-[13px] font-semibold text-white hover:bg-[#172554] disabled:opacity-60"
                >
                  {resetLoading ? (
                    <>
                      <Loader2 size={14} className="ls-spin" />
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound size={14} />
                      <span>Enviar correo de recuperación</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
