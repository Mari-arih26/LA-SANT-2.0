import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Network,
  FileText,
  Sparkles,
  KeyRound,
  Archive,
  ShieldCheck,
  Briefcase,
  Target,
  MessageSquare,
  Bell,
  Search,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  UserCheck,
  Menu,
  X,
  Download,
  Share,
  PlusSquare,
  CheckCheck,
  ShieldAlert,
  ChevronDown,
  Mail,
  Building2,
  MapPin,
  Clock,
  type LucideIcon,
} from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import { ROLE_META, getPermissions, ROLES, formatRemainingTime } from '../utils/rbac';
import {
  clearDeferredInstallPrompt,
  getDeferredInstallPrompt,
  isAppAlreadyInstalled,
  subscribePwaInstall,
  type BeforeInstallPromptEvent,
} from '../utils/pwaInstall';
import type { ActiveAuditSession, AppNotification, ModuleRoute, UserProfile } from '../types/hr';

type NavAccent = 'blue' | 'lilac' | 'emerald';

interface NavCatalogItem {
  id: ModuleRoute;
  label: string;
  section: string;
  icon: LucideIcon;
  accent: NavAccent;
}

const NAV_CATALOG: NavCatalogItem[] = [
  { id: 'dashboard', label: 'Panel Principal', section: 'Gestión', icon: LayoutDashboard, accent: 'blue' },
  { id: 'mensajeria', label: 'Mensajería Interna', section: 'Comunicación', icon: MessageSquare, accent: 'emerald' },
  { id: 'captacion', label: 'Captación y Flyers', section: 'Talento y Desempeño', icon: Briefcase, accent: 'lilac' },
  { id: 'objetivos-smart', label: 'Objetivos SMART', section: 'Talento y Desempeño', icon: Target, accent: 'lilac' },
  { id: 'organigrama', label: 'Organigramas', section: 'Estructura', icon: Network, accent: 'blue' },
  { id: 'descripciones', label: 'Descripciones de Cargo', section: 'Estructura', icon: FileText, accent: 'blue' },
  { id: 'sincronizacion-ia', label: 'Carga de Nómina (IA)', section: 'Operación', icon: Sparkles, accent: 'lilac' },
  { id: 'accesos-temporales', label: 'Usuarios y Accesos', section: 'Gobierno y Control', icon: KeyRound, accent: 'emerald' },
  { id: 'repositorios', label: 'Repositorios Históricos', section: 'Gobierno y Control', icon: Archive, accent: 'blue' },
  { id: 'auditoria', label: 'Auditoría e Informes', section: 'Gobierno y Control', icon: ShieldCheck, accent: 'lilac' },
];

const NAV_ICON_ACTIVE: Record<NavAccent, string> = {
  blue: 'text-[#1E3A8A]',
  lilac: 'text-[#6D28D9]',
  emerald: 'text-[#047857]',
};

const NAV_ICON_IDLE: Record<NavAccent, string> = {
  blue: 'text-blue-300/80',
  lilac: 'text-violet-300/85',
  emerald: 'text-emerald-300/85',
};

const NAV_BADGE_ACTIVE: Record<NavAccent, string> = {
  blue: 'bg-blue-500/12 text-[#1E3A8A]',
  lilac: 'bg-violet-500/12 text-[#6D28D9]',
  emerald: 'bg-emerald-500/12 text-[#047857]',
};

const NAV_ACCENT_BAR: Record<NavAccent, string> = {
  blue: 'bg-[#2563EB]',
  lilac: 'bg-[#7C3AED]',
  emerald: 'bg-[#059669]',
};

interface AppShellProps {
  user: UserProfile;
  gerenciaName?: string | null;
  activeRoute: ModuleRoute;
  onNavigate: (route: ModuleRoute) => void;
  onLogout: () => void;
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  onNotificationClick: (n: AppNotification) => void;
  onMarkAllNotificationsRead: () => void;
  badges: Partial<Record<ModuleRoute, number>>;
  activeAudit?: ActiveAuditSession | null;
  children: React.ReactNode;
}

export default function AppShell({
  user,
  gerenciaName,
  activeRoute,
  onNavigate,
  onLogout,
  globalSearch,
  onGlobalSearchChange,
  notifications,
  unreadNotificationCount,
  onNotificationClick,
  onMarkAllNotificationsRead,
  badges,
  activeAudit,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => getDeferredInstallPrompt()
  );
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [isIosDevice, setIsIosDevice] = useState(false);
  const [isAndroidDevice, setIsAndroidDevice] = useState(false);
  const [isStandalone, setIsStandalone] = useState(() => isAppAlreadyInstalled());

  const notifMenuRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const perms = getPermissions(user.role);
  const roleMeta = ROLE_META[user.role];

  useEffect(() => {
    const ua = window.navigator.userAgent;
    setIsIosDevice(/iPad|iPhone|iPod/.test(ua) && !('MSStream' in window));
    setIsAndroidDevice(/Android/i.test(ua));

    return subscribePwaInstall((prompt, installed) => {
      setDeferredInstallPrompt(prompt);
      if (installed) setIsStandalone(true);
    });
  }, []);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileMenuOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleInstallClick = async () => {
    const promptEvent = deferredInstallPrompt ?? getDeferredInstallPrompt();
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        clearDeferredInstallPrompt();
        setDeferredInstallPrompt(null);
        if (choice.outcome === 'accepted') {
          setIsStandalone(true);
        }
        return;
      } catch {
        clearDeferredInstallPrompt();
        setDeferredInstallPrompt(null);
      }
    }
    setShowInstallGuide(true);
  };

  const allowedNav = NAV_CATALOG.filter((item) => perms.modules.includes(item.id));
  const groupedNav = allowedNav.reduce<Record<string, NavCatalogItem[]>>((acc, item) => {
    if (!acc[item.section]) acc[item.section] = [];
    acc[item.section].push(item);
    return acc;
  }, {});

  const initials = (user.displayName || 'LS')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  const handleNavSelect = (route: ModuleRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const renderNotifDotColor = (n: AppNotification) => {
    if (n.category === 'auditoria') return 'bg-[#7C3AED]';
    if (n.category === 'firma_dc') return 'bg-[#059669]';
    return 'bg-[#2563EB]';
  };

  const resolvedAreaLabel =
    gerenciaName ??
    (user.role === ROLES.ADMIN_PLANIFICACION || user.role === ROLES.ADMIN_CAPTACION
      ? 'Corporativo (Todas las gerencias)'
      : user.role === ROLES.AUDITOR_SGC
        ? user.externalOrganization || 'Auditoría SGC / SGI'
        : 'Sin gerencia asignada');

  const renderProfileDropdown = () => (
    <div ref={profileMenuRef} className="relative border-l border-slate-200/80 pl-2.5">
      <button
        type="button"
        onClick={() => {
          setProfileMenuOpen((open) => !open);
          setNotifOpen(false);
        }}
        aria-haspopup="menu"
        aria-expanded={profileMenuOpen}
        aria-label="Información del usuario y cerrar sesión"
        className={`ls-btn flex items-center gap-2.5 rounded-xl px-1.5 py-1 text-left transition ${
          profileMenuOpen
            ? 'bg-blue-500/8 ring-2 ring-blue-500/15'
            : 'hover:bg-slate-100/80'
        }`}
      >
        <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] text-xs font-semibold text-white shadow-xs">
          {initials}
        </div>
        <div className="hidden text-left leading-tight xl:block">
          <div className="max-w-[190px] truncate text-[13px] font-semibold text-slate-900">
            {user.displayName}
          </div>
          <div className="max-w-[190px] truncate text-[11.5px] text-slate-500">
            {user.sede ?? 'Caracas'}
          </div>
        </div>
        <ChevronDown
          size={14}
          className={`hidden shrink-0 text-slate-400 transition-transform duration-150 sm:block ${
            profileMenuOpen ? 'rotate-180 text-[#1E3A8A]' : ''
          }`}
        />
      </button>

      {profileMenuOpen && (
        <div
          role="menu"
          className="ls-popover ls-popover-in absolute top-12 right-0 z-50 w-[320px] max-w-[92vw] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl"
        >
          {/* Cabecera del usuario activo */}
          <div className="border-b border-slate-100 bg-[#F8FAFD] px-4 py-3.5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] text-sm font-bold text-white shadow-xs">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-bold text-slate-900">
                  {user.displayName}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${roleMeta.badgeClass}`}
                  >
                    {roleMeta.shortLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#047857]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" /> En línea
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Detalles de la sesión iniciada */}
          <div className="space-y-2.5 px-4 py-3.5 text-xs">
            <div className="flex items-start gap-2.5">
              <Mail size={14} className="mt-0.5 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-400">Correo electrónico</div>
                <div className="truncate font-medium text-slate-800">{user.email}</div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Briefcase size={14} className="mt-0.5 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-400">Cargo / Título</div>
                <div className="font-medium text-slate-800">{user.title || roleMeta.label}</div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Building2 size={14} className="mt-0.5 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-400">Gerencia / Alcance</div>
                <div className="font-medium text-slate-800">{resolvedAreaLabel}</div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin size={14} className="mt-0.5 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-400">Sede</div>
                <div className="font-medium text-slate-800">
                  {user.sede ?? 'PLANTA BOLEITA · Caracas'}
                </div>
              </div>
            </div>

            {user.accessExpiresAt && (
              <div className="flex items-start gap-2.5 rounded-xl border border-violet-200/80 bg-violet-500/[0.05] px-2.5 py-2">
                <Clock size={14} className="mt-0.5 shrink-0 text-[#6D28D9]" />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#6D28D9]">
                    Vigencia de acceso temporal
                  </div>
                  <div className="tabular-nums text-[11.5px] font-medium text-slate-700">
                    Hasta {new Date(user.accessExpiresAt).toLocaleDateString('es-VE')} ·{' '}
                    {formatRemainingTime(user.accessExpiresAt)}
                  </div>
                </div>
              </div>
            )}

            {user.lastLoginAt && (
              <div className="tabular-nums border-t border-slate-100 pt-2 text-[11px] text-slate-400">
                Sesión iniciada: {new Date(user.lastLoginAt).toLocaleString('es-VE')}
              </div>
            )}
          </div>

          {/* Acción de cerrar sesión */}
          <div className="border-t border-slate-100 bg-[#F8FAFD] p-2.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setProfileMenuOpen(false);
                onLogout();
              }}
              className="ls-btn flex w-full items-center justify-center gap-2 rounded-xl border border-red-200/80 bg-white px-3 py-2 text-[13px] font-semibold text-[#B91C1C] transition hover:bg-red-50"
            >
              <LogOut size={14} /> Cerrar sesión
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // Portal simplificado para Colaborador (Firma DC + Mensajería Interna)
  if (user.role === 'colaborador') {
    const unreadMsg = badges.mensajeria ?? 0;
    return (
      <div className="flex min-h-screen flex-col bg-[#F6F8FC]">
        <header className="no-print sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 py-2 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-4">
            <LaSanteLogo height={26} showSubtitle={false} />
            <span className="hidden h-5 w-px bg-slate-200 sm:inline-block" />
            <div className="inline-flex rounded-xl bg-slate-100/90 p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeRoute === 'mi-dc'}
                onClick={() => onNavigate('mi-dc')}
                className={`ls-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium ${
                  activeRoute === 'mi-dc'
                    ? 'bg-white text-[#1E3A8A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck size={14} /> Mi Descripción de Cargo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeRoute === 'mensajeria'}
                onClick={() => onNavigate('mensajeria')}
                className={`ls-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium ${
                  activeRoute === 'mensajeria'
                    ? 'bg-white text-[#047857] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare size={14} /> Mensajería
                {unreadMsg > 0 && (
                  <span className="tabular-nums rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#047857]">
                    {unreadMsg}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div ref={notifMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                className="ls-btn relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                aria-label="Centro de notificaciones"
                aria-expanded={notifOpen}
              >
                <Bell size={16} />
                {unreadNotificationCount > 0 && (
                  <span className="tabular-nums absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-bold text-white shadow-xs">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="ls-popover ls-popover-in absolute top-11 right-0 z-50 w-80 overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-[13px] font-semibold text-slate-900">Notificaciones</span>
                    {unreadNotificationCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllNotificationsRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
                      >
                        <CheckCheck size={13} /> Marcar leídas
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="p-5 text-center text-[13px] text-slate-500">
                      Sin notificaciones pendientes.
                    </div>
                  ) : (
                    <div className="ls-light-scroll max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            onNotificationClick(n);
                            setNotifOpen(false);
                          }}
                          className={`ls-row-hover block w-full px-4 py-3 text-left ${
                            n.read === false ? 'bg-blue-500/5' : 'bg-white'
                          }`}
                        >
                          <div className="text-[13px] font-semibold text-slate-900">{n.title}</div>
                          <div className="mt-0.5 text-xs text-slate-600">{n.description}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {renderProfileDropdown()}
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6">
          <div key={activeRoute} className="ls-enter-up">
            {children}
          </div>
        </main>
      </div>
    );
  }

  const renderNavSections = (isCompact: boolean) => (
    <nav
      className="ls-sidebar-scroll flex-1 overflow-y-auto px-3 py-3"
      aria-label="Navegación principal"
    >
      {Object.entries(groupedNav).map(([section, items]) => (
        <div key={section} className="mb-3.5 last:mb-1">
          {!isCompact && (
            <div className="mb-1 px-3 text-[11px] font-medium text-blue-200/55">
              {section}
            </div>
          )}
          <div className="flex flex-col gap-0.5">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute === item.id;
              const badgeCount = badges[item.id] ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavSelect(item.id)}
                  title={isCompact ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`ls-btn relative flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-[13px] ${
                    isCompact ? 'justify-center px-2 py-2' : ''
                  } ${
                    isActive
                      ? 'bg-white font-semibold text-[#0C1E3E] shadow-sm'
                      : 'font-medium text-slate-200/90 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  {isActive && !isCompact && (
                    <span
                      className={`absolute top-1.5 bottom-1.5 left-1 w-1 rounded-full ${NAV_ACCENT_BAR[item.accent]}`}
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    size={16}
                    className={`shrink-0 ${
                      isActive ? NAV_ICON_ACTIVE[item.accent] : NAV_ICON_IDLE[item.accent]
                    }`}
                  />
                  {!isCompact && <span className="flex-1 truncate text-left">{item.label}</span>}
                  {!isCompact && badgeCount > 0 && (
                    <span
                      className={`tabular-nums rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isActive ? NAV_BADGE_ACTIVE[item.accent] : 'bg-white/12 text-white'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const renderSidebarFooter = (isCompact: boolean) => (
    <div className="border-t border-white/10 p-2.5">
      {!isStandalone && !isCompact && (
        <button
          type="button"
          onClick={handleInstallClick}
          className="ls-btn mb-1.5 flex w-full items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-3 py-1.5 text-[12px] font-medium text-slate-200 hover:bg-white/12 hover:text-white"
        >
          <Download size={13} className="shrink-0 text-emerald-400" />
          <span>{isIosDevice ? 'Instalar en iOS' : 'Instalar aplicación'}</span>
        </button>
      )}
      <button
        type="button"
        onClick={onLogout}
        className={`ls-btn flex w-full items-center gap-2 rounded-xl px-3 py-1.5 text-[12.5px] font-medium text-slate-300 hover:bg-white/10 hover:text-white ${
          isCompact ? 'justify-center px-2 py-2' : ''
        }`}
        title="Cerrar sesión"
      >
        <LogOut size={14} className="shrink-0" />
        {!isCompact && <span>Cerrar sesión</span>}
      </button>
    </div>
  );

  const showAdminAuditBanner =
    Boolean(activeAudit?.active) && user.role === ROLES.ADMIN_PLANIFICACION;

  return (
    <div className="flex min-h-screen w-full bg-[#F6F8FC]">
      {/* Sidebar fijo en escritorio con cabecera de marca limpia alineada a 64px */}
      <aside
        className={`no-print fixed top-0 bottom-0 left-0 z-30 hidden flex-col bg-gradient-to-b from-[#0C1E3E] via-[#0F244A] to-[#0A1935] text-white transition-[width] duration-200 lg:flex ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {/* Cabecera de marca en esquina superior izquierda: fondo blanco puro continuo con el topbar (cero cajas toscas) */}
        <div
          className={`flex h-16 shrink-0 items-center border-r border-b border-slate-200/80 bg-white ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!collapsed ? (
            <button
              type="button"
              onClick={() => handleNavSelect(roleMeta.defaultRoute)}
              className="flex items-center text-left focus:outline-none"
              title="Ir al inicio"
            >
              <LaSanteLogo height={24} showSubtitle={false} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="flex items-center justify-center focus:outline-none"
              title="Expandir menú · Laboratorios La Santé"
            >
              <LaSanteLogo compact />
            </button>
          )}

          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="ls-btn inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#0C1E3E]"
              aria-label="Contraer menú lateral"
              title="Contraer menú"
            >
              <PanelLeftClose size={16} />
            </button>
          )}
        </div>

        {/* Botón sutil para expandir cuando está colapsado */}
        {collapsed && (
          <div className="flex justify-center border-b border-white/10 py-2">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="ls-btn inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Expandir menú lateral"
              title="Expandir menú"
            >
              <PanelLeftOpen size={15} />
            </button>
          </div>
        )}

        {renderNavSections(collapsed)}
        {renderSidebarFooter(collapsed)}
      </aside>

      {/* Drawer móvil y tablet */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
        >
          <div
            className="ls-modal-backdrop fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="ls-drawer-in relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-gradient-to-b from-[#0C1E3E] via-[#0F244A] to-[#0A1935] text-white shadow-2xl">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-4">
              <LaSanteLogo height={24} showSubtitle={false} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="ls-btn inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Cerrar menú"
              >
                <X size={18} />
              </button>
            </div>
            {renderNavSections(false)}
            {renderSidebarFooter(false)}
          </aside>
        </div>
      )}

      {/* Área principal */}
      <div
        className={`flex min-h-screen min-w-0 flex-1 flex-col transition-[margin] duration-200 ${
          collapsed ? 'lg:ml-[76px]' : 'lg:ml-64'
        }`}
      >
        {/* Topbar ejecutiva limpia */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="ls-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Abrir menú de navegación"
            >
              <Menu size={18} />
            </button>

            <div className="flex items-center gap-2 lg:hidden">
              <LaSanteLogo height={22} showSubtitle={false} />
            </div>

            <span className="hidden shrink-0 rounded-md bg-blue-500/8 px-2 py-0.5 text-[12px] font-bold tracking-tight text-[#1E3A8A] lg:inline-flex">
              LA-SANT-2.0
            </span>

            <div className="relative hidden max-w-md flex-1 sm:block">
              <Search
                size={15}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                className="h-9.5 w-full rounded-xl border border-slate-200/90 bg-[#F6F8FC] pr-8 pl-9.5 text-[13.5px] text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:bg-white focus:ring-3 focus:ring-blue-500/12 focus:outline-none"
                placeholder="Buscar cargos, DC, gerencias o colaboradores..."
                value={globalSearch}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                aria-label="Buscador global"
              />
              {globalSearch.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => onGlobalSearchChange('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-0.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
                  aria-label="Limpiar búsqueda"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span
              className={`hidden items-center rounded-full border px-3 py-1 text-[12px] font-medium md:inline-flex ${roleMeta.badgeClass}`}
            >
              {roleMeta.shortLabel}
            </span>

            {/* Centro de Notificaciones con despliegue animado */}
            <div ref={notifMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileMenuOpen(false);
                }}
                className={`ls-btn relative inline-flex h-9.5 w-9.5 items-center justify-center rounded-xl border ${
                  notifOpen
                    ? 'border-blue-200 bg-blue-500/10 text-[#1E3A8A]'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                }`}
                aria-label="Centro de notificaciones"
                aria-expanded={notifOpen}
              >
                <Bell size={16} />
                {unreadNotificationCount > 0 && (
                  <span className="tabular-nums absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-bold text-white shadow-xs">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="ls-popover ls-popover-in absolute top-11.5 right-0 z-40 w-[348px] max-w-[92vw] overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFD] px-4 py-3">
                    <div>
                      <div className="text-[13.5px] font-semibold text-slate-900">
                        Centro de notificaciones
                      </div>
                      <div className="text-xs text-slate-500">
                        {unreadNotificationCount > 0
                          ? `${unreadNotificationCount} sin leer`
                          : 'Todo al día'}
                      </div>
                    </div>
                    {unreadNotificationCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllNotificationsRead}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#2563EB] transition-colors hover:bg-blue-500/10"
                      >
                        <CheckCheck size={13} /> Marcar leídas
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-[13px] text-slate-500">
                      No hay notificaciones pendientes.
                    </div>
                  ) : (
                    <div className="ls-light-scroll max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            onNotificationClick(n);
                            setNotifOpen(false);
                          }}
                          className={`ls-row-hover block w-full px-4 py-3 text-left ${
                            n.read === false ? 'bg-blue-500/5' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[13px] font-semibold text-slate-900">{n.title}</span>
                            {n.read === false && (
                              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${renderNotifDotColor(n)}`} />
                            )}
                          </div>
                          <div className="mt-0.5 text-xs leading-relaxed text-slate-600">{n.description}</div>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            {n.createdAt ? (
                              <span className="tabular-nums text-[11px] text-slate-400">
                                {new Date(n.createdAt).toLocaleString('es-VE')}
                              </span>
                            ) : (
                              <span />
                            )}
                            <span className="text-[11px] font-semibold text-[#1D4ED8]">
                              Consultar →
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {renderProfileDropdown()}
          </div>
        </header>

        {/* Buscador móvil compacto */}
        <div className="no-print border-b border-slate-200/80 bg-white px-4 py-2 sm:hidden">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              className="h-9 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] pr-8 pl-8.5 text-[13px] text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              placeholder="Buscar cargos, DC, gerencias..."
              value={globalSearch}
              onChange={(e) => onGlobalSearchChange(e.target.value)}
            />
            {globalSearch.trim().length > 0 && (
              <button
                type="button"
                onClick={() => onGlobalSearchChange('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400"
                aria-label="Limpiar búsqueda"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Banner discreto de Auditoría en Curso para el Administrador */}
        {showAdminAuditBanner && activeAudit && (
          <div className="no-print ls-enter-up border-b border-violet-200/80 bg-violet-500/8 px-4 py-2.5 sm:px-6">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-[13px]">
              <div className="flex items-center gap-2 text-[#5B21B6]">
                <ShieldAlert size={15} className="shrink-0 text-[#6D28D9]" />
                <span>
                  <strong>Auditoría en curso:</strong> {activeAudit.auditorName}
                  {activeAudit.auditorOrg ? ` (${activeAudit.auditorOrg})` : ''} está revisando la documentación del SGI desde{' '}
                  <span className="tabular-nums">
                    {new Date(activeAudit.startedAt).toLocaleString('es-VE')}
                  </span>
                  .
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('mensajeria')}
                  className="ls-btn rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-xs font-medium text-[#5B21B6] hover:bg-violet-50"
                >
                  Mensaje al auditor
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('auditoria')}
                  className="ls-btn rounded-lg bg-[#6D28D9] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#5B21B6]"
                >
                  Ver auditoría
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col p-4 sm:p-6 lg:p-7">
          <div key={activeRoute} className="ls-enter-up flex flex-col gap-6">
            {children}
          </div>
        </main>
      </div>

      {/* Guía adaptada al dispositivo si el navegador no habilitó el diálogo automático */}
      {showInstallGuide && (
        <div
          className="ls-modal-backdrop fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowInstallGuide(false)}
        >
          <div
            className="ls-modal ls-modal-panel w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-bold text-slate-900">
                  {isIosDevice
                    ? 'Instalar en iPhone o iPad'
                    : isAndroidDevice
                      ? 'Instalar en Android'
                      : 'Instalar aplicación en tu PC'}
                </h3>
                <p className="mt-1 text-[13px] text-slate-600">
                  {isIosDevice || isAndroidDevice
                    ? 'Agregue La Santé Gestión Humana a su pantalla de inicio para acceso directo.'
                    : 'Instale La Santé Gestión Humana como aplicación de escritorio en Chrome o Edge.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="ls-btn rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            {isIosDevice ? (
              <ol className="mt-4 space-y-2.5 text-[13.5px] text-slate-700">
                <li className="flex items-start gap-2.5">
                  <Share size={15} className="mt-0.5 shrink-0 text-[#1E3A8A]" />
                  <span>
                    En iPhone o iPad (Safari), pulse <strong>Compartir</strong> en la barra inferior.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <PlusSquare size={15} className="mt-0.5 shrink-0 text-[#1E3A8A]" />
                  <span>
                    Seleccione <strong>Agregar a pantalla de inicio</strong> y confirme.
                  </span>
                </li>
              </ol>
            ) : isAndroidDevice ? (
              <ol className="mt-4 space-y-2.5 text-[13.5px] text-slate-700">
                <li className="flex items-start gap-2.5">
                  <Download size={15} className="mt-0.5 shrink-0 text-[#1E3A8A]" />
                  <span>
                    En Chrome, toque el menú <strong>⋮</strong> en la esquina superior derecha.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <PlusSquare size={15} className="mt-0.5 shrink-0 text-[#1E3A8A]" />
                  <span>
                    Seleccione <strong>Instalar aplicación</strong> (o <strong>Agregar a la pantalla principal</strong>).
                  </span>
                </li>
              </ol>
            ) : (
              <div className="mt-4 space-y-3 text-[13.5px] text-slate-700">
                <ol className="space-y-2.5">
                  <li className="flex items-start gap-2.5">
                    <Download size={15} className="mt-0.5 shrink-0 text-[#1E3A8A]" />
                    <span>
                      En <strong>Google Chrome</strong> o <strong>Microsoft Edge</strong>, haz clic en el ícono de <strong>Instalar</strong> ubicado a la derecha de la barra de direcciones (donde aparece la URL).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <PlusSquare size={15} className="mt-0.5 shrink-0 text-[#1E3A8A]" />
                    <span>
                      Si no aparece el ícono, abre el menú <strong>⋮</strong> (Chrome) o <strong>⋯</strong> (Edge) → <strong>Guardar y compartir</strong> (o <strong>Aplicaciones</strong>) → <strong>Instalar &quot;La Santé · Gestión Humana&quot;</strong>.
                    </span>
                  </li>
                </ol>
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                  <strong>Nota:</strong> El navegador oculta la instalación automática si estás en modo <strong>Incógnito</strong>, si usas Firefox, o si la aplicación <strong>ya está instalada</strong> en tu PC (puedes abrirla desde el menú Inicio o el escritorio).
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="ls-btn h-9 rounded-xl bg-[#1E3A8A] px-4 text-[13px] font-semibold text-white hover:bg-[#172554]"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
