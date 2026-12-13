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
  Search,
  Bell,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  UserCheck,
  CheckCircle2,
  Building2,
  Lock,
  type LucideIcon,
} from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import { ROLES, ROLE_META, getPermissions } from '../utils/rbac';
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
          className={`no-print fixed inset-y-0 left-0 z-30 flex flex-col border-r border-[#1E3A8A] bg-[#172554] text-white transition-all duration-200 ${
            collapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          {/* Cabecera corporativa del Sidebar en contraste oscuro */}
          <div className="flex h-16 items-center justify-between gap-2 border-b border-white/15 px-3.5">
            <LaSanteLogo compact={collapsed} inverted height={20} showSubtitle={false} />
            {!collapsed && (
              <button
                type="button"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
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
                className="mb-2 flex items-center justify-center rounded-lg py-2.5 text-white/80 transition hover:bg-white/10 hover:text-white"
                onClick={() => setCollapsed(false)}
                title="Expandir menú lateral"
              >
                <PanelLeftOpen size={17} />
              </button>
            )}

            {sections.map((sectionName) => (
              <div key={sectionName} className="mb-2.5">
                {!collapsed && (
                  <div className="px-2.5 pt-1.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#C7D2FE]">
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
                          {!collapsed && <span className="truncate">{item.label}</span>}
                          {!collapsed && count > 0 && (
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

          {/* Pie institucional limpio (sin bloques técnicos de Firebase) */}
          <div className="flex flex-col gap-2 border-t border-white/15 p-3">
            {!collapsed && (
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
        {/* Barra superior con contraste estratégico y cabecera corporativa LA-SANT-2.0 */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-t-3 border-t-[#6D28D9] border-b border-b-[#DBEAFE] bg-[#EFF6FF] px-6 shadow-2xs">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            {isCollaborator ? (
              <div className="flex items-center gap-3">
                <LaSanteLogo height={24} showSubtitle={false} />
                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-2.5 py-1 text-xs font-extrabold tracking-wider text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" /> LA-SANT-2.0
                </span>
              </div>
            ) : (
              <>
                <div className="flex shrink-0 items-center gap-2 rounded-lg border border-[#1E3A8A] bg-[#1E3A8A] px-3 py-1.5 text-white shadow-2xs">
                  <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                  <span className="text-xs font-extrabold tracking-wider">LA-SANT-2.0</span>
                  <span className="hidden text-[11px] font-medium text-[#DBEAFE] sm:inline">· SGI</span>
                </div>
                <div className="relative w-full max-w-md">
                  <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#6D28D9]" />
                  <input
                    type="search"
                    placeholder="Buscar cargos, códigos DC-BB-CC-DD, gerencias o colaboradores..."
                    value={globalSearch}
                    onChange={(e) => onGlobalSearchChange(e.target.value)}
                    aria-label="Buscador global"
                    className="h-9.5 w-full rounded-lg border border-[#DBEAFE] bg-white pr-3 pl-9 text-[13.5px] text-slate-900 shadow-2xs transition focus:border-[#6D28D9] focus:outline-none"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5">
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
                className="flex items-center gap-2.5 rounded-lg border border-[#DBEAFE] bg-white px-2.5 py-1.5 shadow-2xs transition hover:border-[#6D28D9]/40 hover:bg-white"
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

        <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 p-6">{children}</main>
      </div>
    </div>
  );
}
