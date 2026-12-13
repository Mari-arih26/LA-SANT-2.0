import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Network,
  FileText,
  Target,
  Sparkles,
  KeyRound,
  Archive,
  ShieldCheck,
  Briefcase,
  Search,
  Bell,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  UserCheck,
  CheckCircle2,
  Building2,
  Lock,
  Menu,
  X,
  Download,
  Share,
  Smartphone,
  type LucideIcon,
} from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import { ROLES, ROLE_META, getPermissions } from '../utils/rbac';
import type { AppNotification, ModuleRoute, UserProfile } from '../types/hr';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface NavCatalogItem {
  id: ModuleRoute;
  label: string;
  section: string;
  icon: LucideIcon;
}

const NAV_CATALOG: NavCatalogItem[] = [
  { id: 'dashboard', label: 'Panel de Métricas', section: 'Gestión', icon: LayoutDashboard },
  { id: 'captacion', label: 'Captación y Flyers', section: 'Talento y Desempeño', icon: Briefcase },
  { id: 'objetivos-smart', label: 'Objetivos SMART', section: 'Talento y Desempeño', icon: Target },
  { id: 'organigrama', label: 'Organigramas', section: 'Estructura', icon: Network },
  { id: 'descripciones', label: 'Descripciones de Cargo', section: 'Estructura', icon: FileText },
  { id: 'sincronizacion-ia', label: 'Actualización BD con IA', section: 'Automatización', icon: Sparkles },
  { id: 'accesos-temporales', label: 'Accesos Temporales', section: 'Gobierno y Control', icon: KeyRound },
  { id: 'repositorios', label: 'Repositorios Históricos', section: 'Gobierno y Control', icon: Archive },
  { id: 'auditoria', label: 'Auditoría SGC / Reportes', section: 'Gobierno y Control', icon: ShieldCheck },
];

interface AppShellProps {
  user: UserProfile;
  activeRoute: ModuleRoute;
  onNavigate: (route: ModuleRoute) => void;
  onLogout: () => void;
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  notifications: AppNotification[];
  onNotificationClick: (n: AppNotification) => void;
  badges: Partial<Record<ModuleRoute, number>>;
  children: React.ReactNode;
}

export default function AppShell({
  user,
  activeRoute,
  onNavigate,
  onLogout,
  globalSearch,
  onGlobalSearchChange,
  notifications,
  onNotificationClick,
  badges,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotif, setShowNotif] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  // PWA install prompt (Desktop / Android) + iOS guide modal
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIosDevice, setIsIosDevice] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);
    const ua = window.navigator.userAgent;
    setIsIosDevice(/iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowIosGuide(true);
  };

  const permissions = getPermissions(user.role);
  const roleInfo = ROLE_META[user.role];
  const isCollaborator = user.role === ROLES.COLABORADOR;

  const allowedNav = NAV_CATALOG.filter((item) => permissions.modules.includes(item.id));
  const sections = Array.from(new Set(allowedNav.map((n) => n.section)));

  const initials = user.displayName
    .split(' ')
    .filter((w) => !w.endsWith('.'))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');

  const handleSelectNav = (route: ModuleRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const showInstallButton = !isStandalone && (Boolean(deferredPrompt) || isIosDevice);

  const renderSidebarContent = (isDrawer: boolean) => {
    const isCompact = !isDrawer && collapsed;
    return (
      <>
        <div className="flex h-16 items-center justify-between gap-2 border-b border-white/15 px-3.5">
          <LaSanteLogo compact={isCompact} inverted height={20} showSubtitle={false} />
          {isDrawer ? (
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Cerrar menú"
            >
              <X size={18} />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
                onClick={() => setCollapsed(true)}
                title="Contraer menú lateral"
                aria-label="Contraer menú lateral"
              >
                <PanelLeftClose size={15} />
              </button>
            )
          )}
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" aria-label="Navegación principal">
          {isCompact && (
            <button
              type="button"
              className="mb-2 flex items-center justify-center rounded-lg py-2.5 text-white/80 transition hover:bg-white/10 hover:text-white"
              onClick={() => setCollapsed(false)}
              title="Expandir menú lateral"
            >
              <PanelLeftOpen size={17} />
            </button>
          )}

          {sections.map((sectionName) => (
            <div key={sectionName} className="mb-3">
              {!isCompact && (
                <div className="px-2.5 pt-1 pb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#C7D2FE]">
                  {sectionName}
                </div>
              )}
              <div className="flex flex-col gap-1">
                {allowedNav
                  .filter((n) => n.section === sectionName)
                  .map((item) => {
                    const Icon = item.icon;
                    const count = badges[item.id] ?? 0;
                    const active = activeRoute === item.id;
                    const isDynamicModule =
                      item.id === 'sincronizacion-ia' ||
                      item.id === 'accesos-temporales' ||
                      item.id === 'objetivos-smart';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectNav(item.id)}
                        title={isCompact ? item.label : undefined}
                        className={`flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2.5 text-left text-[13px] transition ${
                          isCompact ? 'justify-center px-0' : ''
                        } ${
                          active
                            ? isDynamicModule
                              ? 'border-[#DDD6FE] bg-[#F5F3FF] font-semibold text-[#6D28D9] shadow-xs'
                              : 'border-[#DBEAFE] bg-white font-semibold text-[#1E3A8A] shadow-xs'
                            : 'border-transparent font-medium text-white/85 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <Icon
                          size={16}
                          className={`shrink-0 ${
                            active
                              ? isDynamicModule
                                ? 'text-[#6D28D9]'
                                : 'text-[#1D4ED8]'
                              : isDynamicModule
                                ? 'text-[#DDD6FE]'
                                : 'text-[#93C5FD]'
                          }`}
                        />
                        {!isCompact && <span className="truncate">{item.label}</span>}
                        {!isCompact && count > 0 && (
                          <span
                            className={`tabular-nums ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              active
                                ? isDynamicModule
                                  ? 'bg-[#6D28D9] text-white'
                                  : 'bg-[#1D4ED8] text-white'
                                : isDynamicModule
                                  ? 'bg-[#7C3AED] text-white'
                                  : 'bg-white/15 text-white'
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </nav>

        {/* Pie institucional limpio + botón discreto Instalar App */}
        <div className="flex flex-col gap-2 border-t border-white/15 p-3">
          {!isStandalone && !isCompact && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="flex w-full items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-[#D1FAE5] transition hover:bg-white/20 hover:text-white"
            >
              <Download size={14} className="shrink-0 text-[#10B981]" />
              <span>Instalar aplicación</span>
            </button>
          )}
          {!isCompact && (
            <div className="flex items-center gap-2.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-2 text-[11.5px] text-white/85">
              <Building2 size={14} className="shrink-0 text-[#10B981]" />
              <div className="min-w-0">
                <div className="truncate font-semibold text-white">Laboratorios La Santé</div>
                <div className="truncate text-[10.5px] text-[#C7D2FE]">Gestión Humana · SGI</div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onLogout}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#FECACA] transition hover:bg-white/10 hover:text-white ${
              isCompact ? 'justify-center px-0' : ''
            }`}
            title="Cerrar sesión"
          >
            <LogOut size={16} />
            {!isCompact && <span>Cerrar sesión</span>}
          </button>
        </div>
      </>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Sidebar fijo solo en escritorio (lg+) */}
      {!isCollaborator && (
        <aside
          className={`no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-[#1E3A8A] bg-[#172554] text-white transition-all duration-200 lg:flex ${
            collapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          {renderSidebarContent(false)}
        </aside>
      )}

      {/* Drawer móvil / tableta (< lg) */}
      {!isCollaborator && mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex bg-slate-900/55 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="flex h-full w-72 max-w-[84vw] flex-col border-r border-[#1E3A8A] bg-[#172554] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      <div
        className={`flex min-w-0 flex-1 flex-col transition-all duration-200 ${
          isCollaborator ? 'ml-0' : collapsed ? 'lg:ml-[72px]' : 'lg:ml-64'
        }`}
      >
        {/* Barra superior con contraste estratégico y cabecera corporativa LA-SANT-2.0 */}
        <header className="no-print sticky top-0 z-20 flex flex-col border-t-3 border-t-[#6D28D9] border-b border-b-[#DBEAFE] bg-[#EFF6FF] shadow-2xs">
          <div className="flex h-16 items-center justify-between gap-2.5 px-3.5 sm:gap-4 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
              {!isCollaborator && (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#1E3A8A]/20 bg-[#172554] text-white shadow-2xs transition hover:bg-[#1E3A8A] lg:hidden"
                  aria-label="Abrir menú de navegación"
                >
                  <Menu size={19} />
                </button>
              )}

              {isCollaborator ? (
                <div className="flex items-center gap-2.5">
                  <LaSanteLogo height={22} showSubtitle={false} />
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-2.5 py-1 text-xs font-extrabold tracking-wider text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" /> LA-SANT-2.0
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex shrink-0 items-center gap-2 rounded-lg border border-[#1E3A8A] bg-[#1E3A8A] px-2.5 py-1.5 text-white shadow-2xs sm:px-3">
                    <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                    <span className="text-xs font-extrabold tracking-wider">LA-SANT-2.0</span>
                    <span className="hidden text-[11px] font-medium text-[#DBEAFE] sm:inline">· SGI</span>
                  </div>
                  <div className="relative hidden w-full max-w-md md:block">
                    <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#6D28D9]" />
                    <input
                      type="text"
                      placeholder="Buscar cargos, DC, gerencias, colaboradores u objetivos SMART..."
                      value={globalSearch}
                      onChange={(e) => onGlobalSearchChange(e.target.value)}
                      aria-label="Buscador global"
                      className="h-9.5 w-full rounded-lg border border-[#DBEAFE] bg-white pr-8 pl-9 text-[13px] text-slate-900 shadow-2xs transition focus:border-[#6D28D9] focus:outline-none"
                    />
                    {globalSearch && (
                      <button
                        type="button"
                        onClick={() => onGlobalSearchChange('')}
                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Limpiar búsqueda"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5">
              {showInstallButton && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="hidden items-center gap-1.5 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-semibold text-[#047857] transition hover:bg-[#D1FAE5] sm:inline-flex"
                  title="Instalar LA-SANT-2.0 como aplicación"
                >
                  <Download size={13} /> Instalar app
                </button>
              )}

              <span className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold sm:inline-flex ${roleInfo.badgeClass}`}>
                <UserCheck size={12} /> {roleInfo.shortLabel}
              </span>

              {user.role === ROLES.AUDITOR_SGC && (
                <span
                  className="hidden items-center gap-1 rounded-full border border-amber-200 bg-[#FEF3C7] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#B45309] xl:inline-flex"
                  title="Las descargas y ediciones están bloqueadas por política SGC"
                >
                  <Lock size={11} /> Solo lectura · Sin descargas
                </span>
              )}

              {!isCollaborator && (
                <div className="relative">
                  <button
                    type="button"
                    className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DDD6FE] bg-white text-[#6D28D9] shadow-2xs transition hover:bg-[#F5F3FF]"
                    onClick={() => {
                      setShowNotif((prev) => !prev);
                      setShowProfile(false);
                    }}
                    aria-label="Notificaciones"
                  >
                    <Bell size={16} />
                    {notifications.length > 0 && (
                      <span className="tabular-nums absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#6D28D9] px-1 text-[10px] font-bold text-white">
                        {notifications.length}
                      </span>
                    )}
                  </button>

                  {showNotif && (
                    <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-80 max-w-[92vw] overflow-hidden rounded-xl border border-[#DDD6FE] bg-white shadow-lg">
                      <div className="flex items-center justify-between border-b border-[#DDD6FE] bg-[#F5F3FF]/70 px-4 py-3 text-[13.5px] font-semibold text-[#6D28D9]">
                        <span>Alertas de Gestión Humana</span>
                        <span className="tabular-nums rounded-full bg-[#EDE9FE] px-2 py-0.5 text-xs text-[#6D28D9]">
                          {notifications.length}
                        </span>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length === 0 ? (
                          <div className="p-5 text-center text-xs text-slate-500">Sin pendientes inmediatos.</div>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                setShowNotif(false);
                                onNotificationClick(n);
                              }}
                              className="flex w-full flex-col gap-0.5 bg-white px-4 py-3 text-left transition hover:bg-[#F5F3FF]/50"
                            >
                              <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                              <span className="text-xs text-slate-600">{n.description}</span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfile((prev) => !prev);
                    setShowNotif(false);
                  }}
                  className="flex items-center gap-2 rounded-lg border border-[#DBEAFE] bg-white px-2 py-1.5 shadow-2xs transition hover:border-[#6D28D9]/40 hover:bg-white sm:gap-2.5 sm:px-2.5"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1E3A8A] text-[11.5px] font-bold text-white">
                    {initials}
                  </div>
                  <div className="hidden text-left leading-tight sm:block">
                    <div className="text-xs font-semibold text-slate-900">{user.displayName}</div>
                    <div className="text-[11px] text-slate-500">{user.sede ?? 'Caracas, VE'}</div>
                  </div>
                </button>

                {showProfile && (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-72 max-w-[90vw] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                    <div className="border-b border-slate-200 p-3.5">
                      <div className="text-[13.5px] font-semibold text-slate-900">{user.displayName}</div>
                      <div className="mt-0.5 text-xs text-slate-600">{user.title}</div>
                      <div className="mt-1 text-[11.5px] text-slate-500">{user.email}</div>
                      <div className="mt-2 flex items-center gap-1.5 text-[11.5px] font-medium text-[#047857]">
                        <CheckCircle2 size={13} /> Correo corporativo verificado
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5 p-2.5">
                      {!isStandalone && (
                        <button
                          type="button"
                          className="inline-flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] text-xs font-semibold text-[#047857] hover:bg-[#D1FAE5]"
                          onClick={() => {
                            setShowProfile(false);
                            void handleInstallClick();
                          }}
                        >
                          <Smartphone size={13} /> Instalar aplicación (PWA)
                        </button>
                      )}
                      <button
                        type="button"
                        className="inline-flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-white text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEE2E2]/60"
                        onClick={onLogout}
                      >
                        <LogOut size={14} /> Cerrar sesión segura
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Buscador global compacto en pantallas móviles (< md) */}
          {!isCollaborator && (
            <div className="border-t border-[#DBEAFE]/70 px-3.5 py-2 md:hidden">
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#6D28D9]" />
                <input
                  type="text"
                  placeholder="Buscar cargos, DC, gerencias u objetivos SMART..."
                  value={globalSearch}
                  onChange={(e) => onGlobalSearchChange(e.target.value)}
                  aria-label="Buscador global móvil"
                  className="h-9 w-full rounded-lg border border-[#DBEAFE] bg-white pr-8 pl-9 text-xs text-slate-900 focus:border-[#6D28D9] focus:outline-none"
                />
                {globalSearch && (
                  <button
                    type="button"
                    onClick={() => onGlobalSearchChange('')}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400"
                    aria-label="Limpiar búsqueda"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>
          )}
        </header>

        <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-7 p-4 sm:p-6 lg:p-7">
          {children}
        </main>
      </div>

      {/* Guía breve de instalación PWA para iOS / navegadores sin prompt nativo */}
      {showIosGuide && (
        <div
          className="no-print fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-[#DBEAFE] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DBEAFE] bg-[#EFF6FF] px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A]">
                <Smartphone size={17} className="text-[#6D28D9]" /> Instalar La Santé · Gestión Humana
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500"
              >
                <X size={15} />
              </button>
            </div>
            <div className="flex flex-col gap-3 p-5 text-xs leading-relaxed text-slate-700">
              <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/60 p-3.5">
                <div className="flex items-center gap-1.5 font-bold text-[#1E3A8A]">
                  <Share size={14} /> En iPhone / iPad (iOS Safari):
                </div>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                  <li>Toque el botón <strong>Compartir</strong> en la barra inferior de Safari.</li>
                  <li>Deslice y seleccione <strong>"Agregar a pantalla de inicio"</strong>.</li>
                  <li>Confirme tocando <strong>Agregar</strong> para abrirla como aplicación independiente.</li>
                </ol>
              </div>
              <div className="rounded-lg border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3.5">
                <div className="font-bold text-[#047857]">En Android / Computadora (Chrome / Edge):</div>
                <p className="mt-1">
                  Toque el menú del navegador (⋮) y elija <strong>"Instalar aplicación"</strong> o el ícono de instalación en la barra de direcciones.
                </p>
              </div>
              <p className="text-[11px] text-slate-500">
                Por seguridad, la aplicación solo almacena en caché recursos visuales estáticos y nunca guarda datos confidenciales de nómina ni sesiones privadas en caché pública.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
