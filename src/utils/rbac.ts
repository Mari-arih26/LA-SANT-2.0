/**
 * Matriz de Control de Acceso Basado en Roles (RBAC) y Catálogos Oficiales SGI
 * Laboratorios La Santé C.A. — Procedimientos P-G-GH-013 v.3 y P-G-GH-015 v.4
 */

import type {
  DCStatus,
  PositionLevel,
  RoleId,
  RoleMetadata,
  RolePermissions,
  TemporaryAccessGrant,
} from '../types/hr';

export const ROLES: Record<string, RoleId> = {
  ADMIN_PLANIFICACION: 'admin_planificacion',
  ADMIN_CAPTACION: 'admin_captacion',
  GERENTE_AREA: 'gerente_area',
  COLABORADOR: 'colaborador',
  AUDITOR_SGC: 'auditor_sgc',
};

export const ROLE_META: Record<RoleId, RoleMetadata> = {
  admin_planificacion: {
    id: 'admin_planificacion',
    label: 'Administrador · Planificación, Compensación y Nómina',
    shortLabel: 'Admin. Planificación',
    badgeClass: 'bg-blue-500/10 text-[#1E3A8A] border-blue-200/90',
    description:
      'Control integral de organigramas (P-G-GH-013), Descripciones de Cargo (E-G-GH-015#1), ofertas salariales, accesos, nómina y auditoría.',
    defaultRoute: 'dashboard',
  },
  admin_captacion: {
    id: 'admin_captacion',
    label: 'Administrador · Captación y Desempeño',
    shortLabel: 'Captación y Desempeño',
    badgeClass: 'bg-violet-500/10 text-[#6D28D9] border-violet-200/90',
    description:
      'Consulta de solo lectura de DC vigentes, diseño de flyers corporativos, oferta salarial aprobada y evaluación con IA de Objetivos SMART.',
    defaultRoute: 'captacion',
  },
  gerente_area: {
    id: 'gerente_area',
    label: 'Gerente de Área',
    shortLabel: 'Gerente de Área',
    badgeClass: 'bg-emerald-500/10 text-[#047857] border-emerald-200/90',
    description:
      'Revisión y firma del organigrama de su gerencia, edición de DC bajo permiso temporal vigente y formulación de Objetivos SMART.',
    defaultRoute: 'organigrama',
  },
  colaborador: {
    id: 'colaborador',
    label: 'Colaborador (Acceso Temporal de Firma)',
    shortLabel: 'Colaborador',
    badgeClass: 'bg-amber-500/10 text-[#B45309] border-amber-200/90',
    description:
      'Acceso restringido a su Descripción de Cargo asignada para lectura, firma digital y comunicación interna con Gestión Humana.',
    defaultRoute: 'mi-dc',
  },
  auditor_sgc: {
    id: 'auditor_sgc',
    label: 'Auditor de Sistemas de Gestión (SGC / SGI)',
    shortLabel: 'Auditor SGC/SGI',
    badgeClass: 'bg-violet-500/10 text-[#6D28D9] border-violet-200/90',
    description:
      'Auditoría temporal de solo lectura de vigencias, codificación P-G-GH-013 / P-G-GH-015, validaciones y emisión de informes de resultados.',
    defaultRoute: 'auditoria',
  },
};

export const POSITION_LEVELS: PositionLevel[] = [
  'Comité ejecutivo',
  'Grupo gerencial',
  'Coordinador/Supervisor',
  'Especialista',
  'Administrativo',
  'Operativo',
];

export const NIVEL_LLS_TO_OFFICIAL: Record<string, PositionLevel> = {
  'COMITE EJECUTIVO': 'Comité ejecutivo',
  PRESIDENTE: 'Comité ejecutivo',
  'GRUPO GERENCIAL': 'Grupo gerencial',
  'COORDINADOR/SUPERVISOR': 'Coordinador/Supervisor',
  ESPECIALISTA: 'Especialista',
  VENTAS: 'Especialista',
  ADMINIST: 'Administrativo',
  ADMINISTRATIVO: 'Administrativo',
  OPERATIVO: 'Operativo',
  INCES: 'Operativo',
};

export const OFFICIAL_UNIT_ACRONYMS: Record<string, string> = {
  'ger-gg': 'GG',
  'ger-gcc': 'GCC',
  'ger-gcima': 'GCIMA',
  'ger-gope': 'GOPE',
  'ger-ggcr': 'GGCR',
  'ger-gci': 'GCI',
  'ger-gfti': 'GFTI',
  'ger-ggh': 'GGH',
};

export const SGI_VERBS_BY_LEVEL: Record<PositionLevel, string[]> = {
  'Comité ejecutivo': ['Dirigir', 'Definir', 'Establecer', 'Aprobar', 'Formular', 'Gobernar'],
  'Grupo gerencial': ['Planificar', 'Dirigir', 'Gestionar', 'Controlar', 'Aprobar', 'Garantizar', 'Asegurar'],
  'Coordinador/Supervisor': ['Programar', 'Coordinar', 'Supervisar', 'Evaluar', 'Controlar', 'Verificar'],
  Especialista: ['Analizar', 'Diseñar', 'Ejecutar', 'Investigar', 'Validar', 'Elaborar', 'Asesorar'],
  Administrativo: ['Registrar', 'Tramitar', 'Recopilar', 'Elaborar', 'Controlar', 'Apoyar', 'Archivar'],
  Operativo: ['Operar', 'Ejecutar', 'Inspeccionar', 'Muestrear', 'Despachar', 'Sanitizar', 'Acondicionar'],
};

export const DC_STATUSES: Record<string, DCStatus> = {
  NUEVA: 'Nueva',
  ACTUALIZACION: 'Actualización en curso',
  PENDIENTE_VALIDACION: 'Pendiente validación gerencial',
  PENDIENTE_FIRMA: 'Pendiente firma colaborador',
  VIGENTE: 'Vigente',
  OBSOLETA: 'Obsoleta',
};

export const PERMISSIONS: Record<RoleId, RolePermissions> = {
  admin_planificacion: {
    modules: [
      'dashboard',
      'organigrama',
      'descripciones',
      'objetivos-smart',
      'captacion',
      'mensajeria',
      'sincronizacion-ia',
      'accesos-temporales',
      'repositorios',
      'auditoria',
    ],
    canViewCI: true,
    canViewSalary: true,
    canEditSalary: true,
    canCreateEditDC: true,
    canDeleteArchiveDC: true,
    canDeleteOrgPosition: true,
    canApproveDC: true,
    canManageOrgChart: true,
    canValidateOrgChart: true,
    canUploadDB: true,
    canManageTempAccess: true,
    canViewManagerDiffs: true,
    canDownloadFiles: true,
    canExportOrgChart: true,
    canUseAI: true,
    canSignOwnDC: true,
    canViewAuditReports: true,
    canDownloadAuditReports: true,
    canManageSmartObjectives: true,
    canEvaluateSmartObjectives: true,
  },
  admin_captacion: {
    modules: ['captacion', 'organigrama', 'descripciones', 'objetivos-smart', 'mensajeria'],
    canViewCI: false,
    canViewSalary: true,
    canEditSalary: false,
    canCreateEditDC: false,
    canDeleteArchiveDC: true,
    canDeleteOrgPosition: true,
    canApproveDC: false,
    canManageOrgChart: false,
    canValidateOrgChart: false,
    canUploadDB: false,
    canManageTempAccess: false,
    canViewManagerDiffs: false,
    canDownloadFiles: true,
    canExportOrgChart: true,
    canUseAI: false,
    canSignOwnDC: false,
    canViewAuditReports: false,
    canDownloadAuditReports: false,
    canManageSmartObjectives: false,
    canEvaluateSmartObjectives: true,
  },
  gerente_area: {
    modules: ['organigrama', 'descripciones', 'objetivos-smart', 'mensajeria', 'repositorios'],
    canViewCI: true,
    canViewSalary: false,
    canEditSalary: false,
    canCreateEditDC: false,
    canDeleteArchiveDC: false,
    canDeleteOrgPosition: false,
    canApproveDC: false,
    canManageOrgChart: false,
    canValidateOrgChart: true,
    canUploadDB: false,
    canManageTempAccess: false,
    canViewManagerDiffs: true,
    canDownloadFiles: true,
    canExportOrgChart: true,
    canUseAI: false,
    canSignOwnDC: true,
    canViewAuditReports: false,
    canDownloadAuditReports: false,
    canManageSmartObjectives: true,
    canEvaluateSmartObjectives: false,
  },
  colaborador: {
    modules: ['mi-dc', 'mensajeria'],
    canViewCI: false,
    canViewSalary: false,
    canEditSalary: false,
    canCreateEditDC: false,
    canDeleteArchiveDC: false,
    canDeleteOrgPosition: false,
    canApproveDC: false,
    canManageOrgChart: false,
    canValidateOrgChart: false,
    canUploadDB: false,
    canManageTempAccess: false,
    canViewManagerDiffs: false,
    canDownloadFiles: false,
    canExportOrgChart: false,
    canUseAI: false,
    canSignOwnDC: true,
    canViewAuditReports: false,
    canDownloadAuditReports: false,
    canManageSmartObjectives: false,
    canEvaluateSmartObjectives: false,
  },
  auditor_sgc: {
    modules: ['auditoria', 'dashboard', 'organigrama', 'descripciones', 'mensajeria', 'repositorios'],
    canViewCI: false,
    canViewSalary: false,
    canEditSalary: false,
    canCreateEditDC: false,
    canDeleteArchiveDC: false,
    canDeleteOrgPosition: false,
    canApproveDC: false,
    canManageOrgChart: false,
    canValidateOrgChart: false,
    canUploadDB: false,
    canManageTempAccess: false,
    canViewManagerDiffs: true,
    canDownloadFiles: false,
    canExportOrgChart: false,
    canUseAI: false,
    canSignOwnDC: false,
    canViewAuditReports: true,
    canDownloadAuditReports: false,
    canManageSmartObjectives: false,
    canEvaluateSmartObjectives: false,
  },
};

export function getPermissions(role: RoleId): RolePermissions {
  return PERMISSIONS[role] ?? PERMISSIONS.colaborador;
}

export function isUserAccessExpired(
  accessExpiresAt?: string | null,
  now: Date = new Date()
): boolean {
  if (!accessExpiresAt) return false;
  const ts = new Date(accessExpiresAt).getTime();
  if (Number.isNaN(ts)) return false;
  return ts <= now.getTime();
}

export function isGrantActive(grant: TemporaryAccessGrant | null | undefined, now: Date = new Date()): boolean {
  if (!grant || !grant.active) return false;
  return new Date(grant.expiresAt).getTime() > now.getTime();
}

function matchesGrantTarget(
  grant: TemporaryAccessGrant,
  userEmail: string,
  userUid?: string,
  employeeId?: string
): boolean {
  const cleanEmail = userEmail.trim().toLowerCase();
  return Boolean(
    (userUid && grant.targetUid === userUid) ||
      grant.targetEmail.trim().toLowerCase() === cleanEmail ||
      (employeeId && grant.employeeId === employeeId)
  );
}

/** Permiso 1 (Gerente): Validación y firma digital del organigrama de su gerencia */
export function getActiveManagerOrgSignGrant(
  grants: TemporaryAccessGrant[],
  userEmail: string,
  gerenciaId: string,
  userUid?: string
): TemporaryAccessGrant | undefined {
  return grants.find(
    (g) =>
      g.type === 'gerente_org_sign' &&
      matchesGrantTarget(g, userEmail, userUid) &&
      (g.gerenciaId === gerenciaId || g.dcId === gerenciaId) &&
      isGrantActive(g)
  );
}

/** Permiso 2 — Paso A (Gerente): Edición de contenido de DC (sin firma final aún) */
export function getActiveManagerEditGrantForDC(
  grants: TemporaryAccessGrant[],
  userEmail: string,
  dcId: string,
  userUid?: string
): TemporaryAccessGrant | undefined {
  return grants.find(
    (g) =>
      g.type === 'gerente_dc_edit' &&
      matchesGrantTarget(g, userEmail, userUid) &&
      g.dcId === dcId &&
      isGrantActive(g)
  );
}

/** Permiso 2 — Paso B (Gerente): Firma de aprobación "Revisado y Aprobado por" en DC */
export function getActiveManagerSignGrantForDC(
  grants: TemporaryAccessGrant[],
  userEmail: string,
  dcId: string,
  userUid?: string
): TemporaryAccessGrant | undefined {
  return grants.find(
    (g) =>
      g.type === 'gerente_dc_sign' &&
      matchesGrantTarget(g, userEmail, userUid) &&
      g.dcId === dcId &&
      isGrantActive(g)
  );
}

export function getActiveManagerGrantForDC(
  grants: TemporaryAccessGrant[],
  userEmail: string,
  dcId: string,
  userUid?: string
): TemporaryAccessGrant | undefined {
  return getActiveManagerEditGrantForDC(grants, userEmail, dcId, userUid);
}

/** Permiso Colaborador: Solo lectura y firma de su DC asignada */
export function getActiveCollaboratorGrant(
  grants: TemporaryAccessGrant[],
  userEmail: string,
  userUid?: string,
  employeeId?: string
): TemporaryAccessGrant | undefined {
  return grants.find(
    (g) =>
      g.type === 'colaborador_dc_sign' &&
      matchesGrantTarget(g, userEmail, userUid, employeeId) &&
      isGrantActive(g)
  );
}

export function isManagerialLevel(level: PositionLevel | string): boolean {
  return level === 'Comité ejecutivo' || level === 'Grupo gerencial';
}

export function normalizeNivelLLS(raw?: string): PositionLevel {
  if (!raw) return 'Especialista';
  const clean = raw.trim().toUpperCase();
  if (NIVEL_LLS_TO_OFFICIAL[clean]) return NIVEL_LLS_TO_OFFICIAL[clean];
  const found = POSITION_LEVELS.find((lv) => lv.toUpperCase() === clean);
  return found ?? 'Especialista';
}

export function formatRemainingTime(expiresAt: string): string {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Vencido';
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${days}d ${remHours}h restantes`;
  }
  return `${hours}h ${minutes}m restantes`;
}
