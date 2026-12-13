/**
 * Pure serialization, sanitization, and schema validation helpers
 * synced with firebase-blueprint.json and firestore.rules.
 */

import type { RoleId } from '../types/hr';

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export const VALID_ROLES: readonly RoleId[] = [
  'admin_planificacion',
  'admin_captacion',
  'gerente_area',
  'colaborador',
  'auditor_sgc',
] as const;

export const VALID_POSITION_LEVELS = [
  'Comité ejecutivo',
  'Grupo gerencial',
  'Coordinador/Supervisor',
  'Especialista',
  'Administrativo',
  'Operativo',
] as const;

export const VALID_DC_STATUSES = [
  'Nueva',
  'Actualización en curso',
  'Pendiente validación gerencial',
  'Pendiente firma colaborador',
  'Vigente',
  'Obsoleta',
] as const;

export const ALLOWED_COLLECTION_KEYS: Record<string, readonly string[]> = {
  users: [
    'uid', 'email', 'displayName', 'title', 'role', 'gerenciaId',
    'employeeId', 'positionId', 'sede', 'ci', 'emailVerified', 'createdAt', 'updatedAt',
  ],
  gerencias: [
    'id', 'sigla', 'code', 'fullCode', 'footerCode', 'name', 'direccionLibro6',
    'sede', 'version', 'effectiveDate', 'lastUpdated', 'status', 'managerName',
    'managerEmail', 'managerValidation', 'ghApproval', 'createdAt', 'updatedAt',
  ],
  positions: [
    'id', 'code', 'title', 'gerenciaId', 'department', 'sede', 'level',
    'bandaSG', 'parentId', 'isAdvisory', 'headcountBudget', 'dcId',
    'salaryOffer', 'createdAt', 'updatedAt',
  ],
  employees: [
    'id', 'uid', 'ficha', 'tipoNomina', 'positionId', 'positionCode',
    'positionTitle', 'gerenciaId', 'gerenciaDpto', 'fullName', 'nacionalidad',
    'ci', 'email', 'fechaIngreso', 'hireYear', 'bandaSG', 'nivelLLS',
    'ceco', 'descripcionCeco', 'localidad', 'sede', 'nivelEduc',
    'profesion', 'dcSigned', 'dcSignedAt', 'movedPosition', 'createdAt', 'updatedAt',
  ],
  jobDescriptions: [
    'id', 'formatCode', 'procedureCode', 'sgiCode', 'positionId', 'positionCode',
    'title', 'suplente', 'gerenciaId', 'gerenciaName', 'department', 'sede',
    'level', 'reportsTo', 'version', 'status', 'originDate', 'validatedAt',
    'validatedBy', 'elaboratedBy', 'reviewedByQuality', 'approvedByCommittee',
    'purpose', 'finalidades', 'naturalezaAlcance', 'relaciones', 'perfil',
    'managerValidation', 'collaboratorSignatures', 'managerChangeLogs',
    'createdAt', 'updatedAt',
  ],
  temporaryAccess: [
    'id', 'type', 'targetUid', 'targetEmail', 'targetName', 'targetRole',
    'employeeId', 'dcId', 'dcTitle', 'gerenciaName', 'grantedBy', 'grantedByUid',
    'grantedAt', 'expiresAt', 'expiresAtTimestamp', 'active', 'reason',
    'accessToken', 'createdAt', 'updatedAt',
  ],
  orgChartHistory: [
    'id', 'gerenciaId', 'gerenciaCode', 'gerenciaName', 'version',
    'originDate', 'archivedAt', 'validatedBy', 'validatedAt', 'totalPositions',
    'totalEmployees', 'summary', 'nodesSnapshot', 'createdAt',
  ],
  dcHistory: [
    'id', 'dcId', 'sgiCode', 'positionCode', 'title', 'gerenciaId',
    'gerenciaName', 'version', 'originDate', 'validatedAt', 'archivedAt',
    'validatedBy', 'changeSummary', 'purpose', 'finalidades', 'createdAt',
  ],
  auditLogs: [
    'id', 'actorUid', 'timestamp', 'actorName', 'actorRole',
    'action', 'entityType', 'entityCode', 'details', 'createdAt',
  ],
};

export function isValidFirestoreId(id: unknown): id is string {
  return typeof id === 'string' && ID_PATTERN.test(id);
}

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'doc'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}-${Date.now()}`;
}

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    // Preserve Firestore sentinels / Timestamp / Date objects untouched
    if (
      value instanceof Date ||
      typeof (value as { toDate?: unknown }).toDate === 'function' ||
      typeof (value as { isEqual?: unknown }).isEqual === 'function' ||
      Object.getPrototypeOf(value) !== Object.prototype
    ) {
      return value;
    }
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        result[k] = stripUndefinedDeep(v);
      }
    }
    return result as T;
  }
  return value;
}

export function convertTimestampsToIso<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object' && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString() as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => convertTimestampsToIso(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = convertTimestampsToIso(v);
    }
    return out as T;
  }
  return value;
}

export function filterAllowedKeys(
  collectionName: string,
  payload: Record<string, unknown>
): Record<string, unknown> {
  const allowed = ALLOWED_COLLECTION_KEYS[collectionName];
  if (!allowed) return payload;
  const allowedSet = new Set(allowed);
  const filtered: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (allowedSet.has(k) && v !== undefined) {
      filtered[k] = v;
    }
  }
  return filtered;
}

export function toFirestoreCreatePayload(
  collectionName: string,
  data: Record<string, unknown>,
  serverTimestampSentinel: unknown,
  opts?: { appendOnly?: boolean; extraFields?: Record<string, unknown> }
): Record<string, unknown> {
  const cleaned = stripUndefinedDeep({ ...data, ...(opts?.extraFields ?? {}) });

  // Preserve historical string createdAt as originDate before stamping serverTimestamp
  if (typeof cleaned.createdAt === 'string' && !cleaned.originDate) {
    cleaned.originDate = cleaned.createdAt;
  }

  cleaned.createdAt = serverTimestampSentinel;
  if (!opts?.appendOnly) {
    cleaned.updatedAt = serverTimestampSentinel;
  } else {
    delete cleaned.updatedAt;
  }

  return filterAllowedKeys(collectionName, cleaned);
}

export function toFirestoreUpdatePayload(
  collectionName: string,
  partial: Record<string, unknown>,
  serverTimestampSentinel: unknown
): Record<string, unknown> {
  const cleaned = stripUndefinedDeep({ ...partial });
  // Never mutate immortal keys during updates
  delete cleaned.id;
  delete cleaned.uid;
  delete cleaned.createdAt;
  cleaned.updatedAt = serverTimestampSentinel;
  return filterAllowedKeys(collectionName, cleaned);
}

export function buildUserProfileCreatePayload(
  input: {
    uid: string;
    email: string;
    displayName: string;
    emailVerified: boolean;
  },
  isBootstrappedAdmin: boolean,
  serverTimestampSentinel: unknown
): Record<string, unknown> {
  return filterAllowedKeys('users', {
    uid: input.uid,
    email: input.email.trim().toLowerCase(),
    displayName: (input.displayName || input.email.split('@')[0] || 'Usuario La Santé').slice(0, 150),
    title: isBootstrappedAdmin
      ? 'Administrador SGI — Planificación, Compensación y Nómina'
      : 'Colaborador Corporativo',
    role: isBootstrappedAdmin ? 'admin_planificacion' : 'colaborador',
    gerenciaId: isBootstrappedAdmin ? 'ger-ggh' : null,
    sede: 'PLANTA BOLEITA — Caracas',
    emailVerified: input.emailVerified,
    createdAt: serverTimestampSentinel,
    updatedAt: serverTimestampSentinel,
  });
}

export function hydrateDomainDoc<T extends Record<string, unknown>>(
  docId: string,
  rawData: Record<string, unknown>
): T {
  const converted = convertTimestampsToIso(rawData);
  const hydrated: Record<string, unknown> = {
    ...converted,
    id: (converted.id as string | undefined) ?? docId,
  };
  if (typeof converted.originDate === 'string' && converted.originDate.length > 0) {
    hydrated.createdAt = converted.originDate;
  }
  return hydrated as T;
}

export function validateCreatePayloadAgainstBlueprint(
  collectionName: string,
  docId: string,
  payload: Record<string, unknown>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!isValidFirestoreId(docId)) {
    errors.push(`Invalid document ID "${docId}" (must match ^[a-zA-Z0-9_-]{1,128}$).`);
  }
  const allowed = ALLOWED_COLLECTION_KEYS[collectionName];
  if (!allowed) {
    errors.push(`Unknown collection "${collectionName}".`);
    return { valid: false, errors };
  }
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(payload)) {
    if (!allowedSet.has(key)) {
      errors.push(`Disallowed shadow field "${key}" in collection "${collectionName}".`);
    }
  }
  if (collectionName === 'users') {
    if (typeof payload.role !== 'string' || !VALID_ROLES.includes(payload.role as RoleId)) {
      errors.push(`Invalid role "${String(payload.role)}".`);
    }
  }
  if (collectionName === 'jobDescriptions') {
    if (
      typeof payload.status !== 'string' ||
      !(VALID_DC_STATUSES as readonly string[]).includes(payload.status)
    ) {
      errors.push(`Invalid DC status "${String(payload.status)}".`);
    }
    if (typeof payload.purpose === 'string' && payload.purpose.length > 4000) {
      errors.push('JobDescription.purpose exceeds 4000 characters.');
    }
  }
  return { valid: errors.length === 0, errors };
}
