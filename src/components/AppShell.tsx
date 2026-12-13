import React, { useState } from 'react';
import {
  LayoutDashboard,
  Network,
  FileText,
  Sparkles,
  KeyRound,
  Archive,
  ShieldCheck,
  Briefcase,
  Settings,
  Search,
  Bell,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  UserCheck,
  CheckCircle2,
  Database,
  Lock,
  type LucideIcon,
} from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import { ROLES, ROLE_META, getPermissions } from '../utils/rbac';
import { isFirebaseConfigured } from '../firebase/config';
import type { AppNotification, ModuleRoute, UserProfile } from '../types/hr';

interface NavCatalogItem {
  id: ModuleRoute;
  label: string;
  section: string;
  icon: LucideIcon;
}

const NAV_CATALOG: NavCatalogItem[] = [
  { id: 'dashboard', label: 'Panel de Métricas', section: 'Gestión', icon: LayoutDashboard },
  { id: 'captacion', label: 'Portal de Captación', section: 'Reclutamiento', icon: Briefcase },
  { id: 'organigrama', label: 'Organigramas', section: 'Estructura', icon: Network },
  { id: 'descripciones', label: 'Descripciones de Cargo', section: 'Estructura', icon: FileText },
  { id: 'sincronizacion-ia', label: 'Actualización BD con IA', section: 'Automatización', icon: Sparkles },
  { id: 'accesos-temporales', label: 'Accesos Temporales', section: 'Gobierno y Control', icon: KeyRound },
  { id: 'repositorios', label: 'Repositorios Históricos', section: 'Gobierno y Control', icon: Archive },
  { id: 'auditoria', label: 'Auditoría SGC / Reportes', section: 'Gobierno y Control', icon: ShieldCheck },
  { id: 'configuracion', label: 'Firebase y Configuración', section: 'Sistema', icon: Settings },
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
  const [showNotif, setShowNotif] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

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

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {!isCollaborator && (
        <aside
          className={`no-print fixed inset-y-0 left-0 z-30 flex flex-col border-r border-slate-200 bg-white transition-all duration-200 ${
            collapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          <div className="flex h-16 items-center justify-between gap-2 border-b border-slate-200 px-4">
            <LaSanteLogo compact={collapsed} height={24} />
            {!collapsed && (
              <button
                type="button"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                onClick={() => setCollapsed(true)}
                title="Contraer menú lateral"
                aria-label="Contraer menú lateral"
              >
                <PanelLeftClose size={15} />
              </button>
            )}
          </div>

          <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" aria-label="Navegación principal">
            {collapsed && (
              <button
                type="button"
                className="mb-2 flex items-center justify-center rounded-lg py-2.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                onClick={() => setCollapsed(false)}
                title="Expandir menú lateral"
              >
                <PanelLeftOpen size={17} />
              </button>
            )}

            {sections.map((sectionName) => (
              <div key={sectionName} className="mb-2">
                {!collapsed && (
                  <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {sectionName}
                  </div>
                )}
                {allowedNav
                  .filter((n) => n.section === sectionName)
                  .map((item) => {
                    const Icon = item.icon;
                    const count = badges[item.id] ?? 0;
                    const active = activeRoute === item.id;
                    const isDynamicModule = item.id === 'sincronizacion-ia' || item.id === 'accesos-temporales';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onNavigate(item.id)}
                        title={collapsed ? item.label : undefined}
                        className={`flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-[13px] transition ${
                          collapsed ? 'justify-center px-0' : ''
                        } ${
                          active
                            ? isDynamicModule
                              ? 'border-[#DDD6FE] bg-[#F5F3FF] font-semibold text-[#6D28D9]'
                              : 'border-[#DBEAFE] bg-[#EFF6FF] font-semibold text-[#1E3A8A]'
                            : 'border-transparent font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <Icon
                          size={16}
                          className={`shrink-0 ${
                            active
                              ? isDynamicModule
                                ? 'text-[#6D28D9]'
                                : 'text-[#1D4ED8]'
                              : ''
                          }`}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                        {!collapsed && count > 0 && (
                          <span
                            className={`tabular-nums ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              active
                                ? isDynamicModule
                                  ? 'bg-[#6D28D9] text-white'
                                  : 'bg-[#1D4ED8] text-white'
                                : isDynamicModule
                                  ? 'bg-[#EDE9FE] text-[#6D28D9]'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            ))}
          </nav>

          <div className="flex flex-col gap-2 border-t border-slate-200 p-3">
            {!collapsed && (
              <div className="flex items-center gap-2 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/60 px-2.5 py-2 text-[11.5px] text-slate-600">
                <Database size={14} className={isFirebaseConfigured ? 'text-[#059669]' : 'text-[#1D4ED8]'} />
                <div>
                  <div className="font-semibold text-[#1E3A8A]">
                    {isFirebaseConfigured ? 'Firebase Conectado' : 'Modo Demo Local'}
                  </div>
                  <div className="text-[11px]">Caracas, VE · SGI v2.5</div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={onLogout}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#B91C1C] transition hover:bg-[#FEE2E2]/60 ${
                collapsed ? 'justify-center px-0' : ''
              }`}
              title="Cerrar sesión"
            >
              <LogOut size={16} />
              {!collapsed && <span>Cerrar sesión</span>}
            </button>
          </div>
        </aside>
      )}

      <div
        className={`flex min-w-0 flex-1 flex-col transition-all duration-200 ${
          isCollaborator ? 'ml-0' : collapsed ? 'ml-[72px]' : 'ml-64'
        }`}
      >
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {isCollaborator ? (
              <LaSanteLogo />
            ) : (
              <div className="relative w-full max-w-md">
                <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  placeholder="Buscar cargos, códigos DC-BB-CC-DD, gerencias o colaboradores..."
                  value={globalSearch}
                  onChange={(e) => onGlobalSearchChange(e.target.value)}
                  aria-label="Buscador global"
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-[#F8FAFC] pr-3 pl-9 text-[13.5px] text-slate-900 transition focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${roleInfo.badgeClass}`}>
              <UserCheck size={12} /> {roleInfo.shortLabel}
            </span>

            {user.role === ROLES.AUDITOR_SGC && (
              <span
                className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-[#FEF3C7] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#B45309]"
                title="Las descargas y ediciones están bloqueadas por política SGC"
              >
                <Lock size={11} /> Solo lectura · Sin descargas
              </span>
            )}

            {!isCollaborator && (
              <div className="relative">
                <button
                  type="button"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#DDD6FE] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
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
                  <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-85 overflow-hidden rounded-xl border border-[#DDD6FE] bg-white shadow-lg">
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
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 transition hover:border-[#DBEAFE] hover:bg-[#EFF6FF]/40"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1E3A8A] text-[11.5px] font-bold text-white">
                  {initials}
                </div>
                <div className="text-left leading-tight">
                  <div className="text-xs font-semibold text-slate-900">{user.displayName}</div>
                  <div className="text-[11px] text-slate-500">{user.sede ?? 'Caracas, VE'}</div>
                </div>
              </button>

              {showProfile && (
                <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                  <div className="border-b border-slate-200 p-3.5">
                    <div className="text-[13.5px] font-semibold text-slate-900">{user.displayName}</div>
                    <div className="mt-0.5 text-xs text-slate-600">{user.title}</div>
                    <div className="mt-1 text-[11.5px] text-slate-500">{user.email}</div>
                    <div className="mt-2 flex items-center gap-1.5 text-[11.5px] font-medium text-[#047857]">
                      <CheckCircle2 size={13} /> Correo corporativo verificado
                    </div>
                  </div>
                  <div className="p-2.5">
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
        </header>

        <main className="mx-auto flex w-full max-w-[1480px] flex-col gap-6 p-6">{children}</main>
      </div>
    </div>
  );
}
