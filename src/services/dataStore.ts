/**
 * Capa de servicios Firebase (Google Auth, Cloud Firestore, Firebase Storage)
 * con respaldo separado en Modo Exploración Local (localStorage) para pruebas offline.
 */

import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User as FirebaseUser,
  type Unsubscribe,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  limit,
  serverTimestamp,
  Timestamp,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import {
  auth,
  db,
  storage,
  googleProvider,
  isFirebaseConfigured,
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
} from '../firebase/config';
import {
  buildUserProfileCreatePayload,
  hydrateDomainDoc,
  sanitizeFirestoreId,
  toFirestoreCreatePayload,
  toFirestoreUpdatePayload,
} from '../utils/firestoreSerializer';
import type {
  AppState,
  AuditLogEntry,
  DCHistoryItem,
  Employee,
  Gerencia,
  JobDescription,
  OrgChartHistoryItem,
  Position,
  RoleId,
  SessionMode,
  TemporaryAccessGrant,
  UserProfile,
} from '../types/hr';
import {
  DEMO_USERS,
  INITIAL_GERENCIAS,
  INITIAL_POSITIONS,
  INITIAL_EMPLOYEES,
  INITIAL_JOB_DESCRIPTIONS,
  INITIAL_TEMP_ACCESS,
  INITIAL_ORG_HISTORY,
  INITIAL_DC_HISTORY,
  INITIAL_AUDIT_LOGS,
} from '../data/seedData';

const STORAGE_KEY = 'lasante_gh_state_v2';
const SESSION_KEY = 'lasante_gh_demo_session_v3';

export interface RestoredSession {
  user: UserProfile | null;
  mode: SessionMode | null;
}

export function getInitialLocalState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.gerencias) && Array.isArray(parsed.positions)) {
        return parsed;
      }
    }
  } catch {
    // fallback to seed
  }
  const initial: AppState = {
    gerencias: INITIAL_GERENCIAS,
    positions: INITIAL_POSITIONS,
    employees: INITIAL_EMPLOYEES,
    jobDescriptions: INITIAL_JOB_DESCRIPTIONS,
    temporaryAccess: INITIAL_TEMP_ACCESS,
    orgChartHistory: INITIAL_ORG_HISTORY,
    dcHistory: INITIAL_DC_HISTORY,
    auditLogs: INITIAL_AUDIT_LOGS,
  };
  saveLocalState(initial);
  return initial;
}

export function getEmptyAppState(): AppState {
  return {
    gerencias: [],
    positions: [],
    employees: [],
    jobDescriptions: [],
    temporaryAccess: [],
    orgChartHistory: [],
    dcHistory: [],
    auditLogs: [],
  };
}

export function saveLocalState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('No se pudo persistir en localStorage:', err);
  }
}

export function resetLocalDemoState(): AppState {
  localStorage.removeItem(STORAGE_KEY);
  return getInitialLocalState();
}

async function resolveOrBootstrapFirebaseUser(fbUser: FirebaseUser): Promise<UserProfile> {
  if (!db) {
    throw new Error('Cloud Firestore no está inicializado.');
  }
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const hydrated = hydrateDomainDoc<Record<string, unknown>>(
      snap.id,
      snap.data() as Record<string, unknown>
    );
    return {
      uid: fbUser.uid,
      email: (hydrated.email as string) || fbUser.email || '',
      displayName: (hydrated.displayName as string) || fbUser.displayName || 'Usuario La Santé',
      title: (hydrated.title as string) || 'Colaborador Corporativo',
      role: (hydrated.role as RoleId) || 'colaborador',
      gerenciaId: (hydrated.gerenciaId as string | null) ?? null,
      employeeId: hydrated.employeeId as string | undefined,
      positionId: hydrated.positionId as string | undefined,
      sede: hydrated.sede as string | undefined,
      ci: hydrated.ci as string | undefined,
      emailVerified: fbUser.emailVerified,
    };
  }

  const emailLower = (fbUser.email ?? '').trim().toLowerCase();
  const isBootstrappedAdmin =
    fbUser.emailVerified && emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  const createPayload = buildUserProfileCreatePayload(
    {
      uid: fbUser.uid,
      email: emailLower,
      displayName: fbUser.displayName ?? emailLower.split('@')[0] ?? 'Usuario La Santé',
      emailVerified: fbUser.emailVerified,
    },
    isBootstrappedAdmin,
    serverTimestamp()
  );

  try {
    await setDoc(userRef, createPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return {
    uid: fbUser.uid,
    email: emailLower,
    displayName: createPayload.displayName as string,
    title: createPayload.title as string,
    role: createPayload.role as RoleId,
    gerenciaId: (createPayload.gerenciaId as string | null) ?? null,
    sede: createPayload.sede as string | undefined,
    emailVerified: fbUser.emailVerified,
  };
}

export async function loginWithGoogle(): Promise<UserProfile> {
  if (!isFirebaseConfigured || !auth || !googleProvider) {
    throw new Error('Firebase Authentication no está configurado en este entorno.');
  }
  const cred = await signInWithPopup(auth, googleProvider);
  if (!cred.user.emailVerified) {
    await signOut(auth);
    throw new Error('Su cuenta de Google debe tener el correo electrónico verificado para acceder.');
  }
  localStorage.removeItem(SESSION_KEY);
  return resolveOrBootstrapFirebaseUser(cred.user);
}

export function loginDemoPersona(email: string): UserProfile {
  const cleanEmail = email.trim().toLowerCase();
  const found = DEMO_USERS.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!found) {
    throw new Error('Perfil de demostración no encontrado.');
  }
  const { password: _pwd, ...sessionUser } = found;
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
  return sessionUser;
}

export async function logoutSession(): Promise<void> {
  localStorage.removeItem(SESSION_KEY);
  if (isFirebaseConfigured && auth?.currentUser) {
    await signOut(auth);
  }
}

export function restoreSavedSession(callback: (session: RestoredSession) => void): Unsubscribe {
  if (isFirebaseConfigured && auth && db) {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && fbUser.emailVerified) {
        try {
          const profile = await resolveOrBootstrapFirebaseUser(fbUser);
          callback({ user: profile, mode: 'firebase' });
          return;
        } catch (err) {
          console.error('Error al restaurar sesión Firebase:', err);
          callback({ user: null, mode: null });
          return;
        }
      }

      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (raw) {
          callback({ user: JSON.parse(raw) as UserProfile, mode: 'demo' });
          return;
        }
      } catch {
        // ignore parse errors
      }
      callback({ user: null, mode: null });
    });
  }

  try {
    const raw = localStorage.getItem(SESSION_KEY);
    callback(raw ? { user: JSON.parse(raw) as UserProfile, mode: 'demo' } : { user: null, mode: null });
  } catch {
    callback({ user: null, mode: null });
  }
  return () => {};
}

async function queryCollectionBounded<T extends Record<string, unknown>>(
  collectionName: string,
  constraints: QueryConstraint[] = [],
  maxDocs = 200
): Promise<T[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, collectionName), ...constraints, limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      hydrateDomainDoc<T>(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function loadRoleScopedCollections(
  user: UserProfile,
  mode: SessionMode
): Promise<AppState> {
  if (mode === 'demo' || !isFirebaseConfigured || !db || !auth?.currentUser) {
    return getInitialLocalState();
  }

  const base = getEmptyAppState();
  const role = user.role;

  if (role === 'admin_planificacion') {
    const [
      gerencias,
      positions,
      employees,
      jobDescriptions,
      temporaryAccess,
      orgChartHistory,
      dcHistory,
      auditLogs,
    ] = await Promise.all([
      queryCollectionBounded<Gerencia & Record<string, unknown>>('gerencias'),
      queryCollectionBounded<Position & Record<string, unknown>>('positions'),
      queryCollectionBounded<Employee & Record<string, unknown>>('employees'),
      queryCollectionBounded<JobDescription & Record<string, unknown>>('jobDescriptions'),
      queryCollectionBounded<TemporaryAccessGrant & Record<string, unknown>>('temporaryAccess'),
      queryCollectionBounded<OrgChartHistoryItem & Record<string, unknown>>('orgChartHistory'),
      queryCollectionBounded<DCHistoryItem & Record<string, unknown>>('dcHistory'),
      queryCollectionBounded<AuditLogEntry & Record<string, unknown>>('auditLogs'),
    ]);
    return {
      gerencias,
      positions,
      employees,
      jobDescriptions,
      temporaryAccess,
      orgChartHistory,
      dcHistory,
      auditLogs: auditLogs.sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    };
  }

  if (role === 'admin_captacion') {
    const [gerencias, positions, jobDescriptions] = await Promise.all([
      queryCollectionBounded<Gerencia & Record<string, unknown>>('gerencias'),
      queryCollectionBounded<Position & Record<string, unknown>>('positions'),
      queryCollectionBounded<JobDescription & Record<string, unknown>>('jobDescriptions'),
    ]);
    return { ...base, gerencias, positions, jobDescriptions };
  }

  if (role === 'auditor_sgc') {
    const [gerencias, positions, jobDescriptions, orgChartHistory, dcHistory, auditLogs] =
      await Promise.all([
        queryCollectionBounded<Gerencia & Record<string, unknown>>('gerencias'),
        queryCollectionBounded<Position & Record<string, unknown>>('positions'),
        queryCollectionBounded<JobDescription & Record<string, unknown>>('jobDescriptions'),
        queryCollectionBounded<OrgChartHistoryItem & Record<string, unknown>>('orgChartHistory'),
        queryCollectionBounded<DCHistoryItem & Record<string, unknown>>('dcHistory'),
        queryCollectionBounded<AuditLogEntry & Record<string, unknown>>('auditLogs'),
      ]);
    return {
      ...base,
      gerencias,
      positions,
      jobDescriptions,
      orgChartHistory,
      dcHistory,
      auditLogs: auditLogs.sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    };
  }

  if (role === 'gerente_area' && user.gerenciaId) {
    const gId = user.gerenciaId;
    const [
      gerencias,
      positions,
      employees,
      jobDescriptions,
      temporaryAccess,
      orgChartHistory,
      dcHistory,
    ] = await Promise.all([
      queryCollectionBounded<Gerencia & Record<string, unknown>>('gerencias', [where('id', '==', gId)]),
      queryCollectionBounded<Position & Record<string, unknown>>('positions', [where('gerenciaId', '==', gId)]),
      queryCollectionBounded<Employee & Record<string, unknown>>('employees', [where('gerenciaId', '==', gId)]),
      queryCollectionBounded<JobDescription & Record<string, unknown>>('jobDescriptions', [where('gerenciaId', '==', gId)]),
      queryCollectionBounded<TemporaryAccessGrant & Record<string, unknown>>('temporaryAccess', [where('targetEmail', '==', user.email)]),
      queryCollectionBounded<OrgChartHistoryItem & Record<string, unknown>>('orgChartHistory', [where('gerenciaId', '==', gId)]),
      queryCollectionBounded<DCHistoryItem & Record<string, unknown>>('dcHistory', [where('gerenciaId', '==', gId)]),
    ]);
    return {
      ...base,
      gerencias,
      positions,
      employees,
      jobDescriptions,
      temporaryAccess,
      orgChartHistory,
      dcHistory,
    };
  }

  if (role === 'colaborador') {
    const [employees, temporaryAccess] = await Promise.all([
      queryCollectionBounded<Employee & Record<string, unknown>>('employees', [where('email', '==', user.email)]),
      queryCollectionBounded<TemporaryAccessGrant & Record<string, unknown>>('temporaryAccess', [where('targetEmail', '==', user.email)]),
    ]);
    let jobDescriptions: JobDescription[] = [];
    if (user.positionId) {
      jobDescriptions = await queryCollectionBounded<JobDescription & Record<string, unknown>>(
        'jobDescriptions',
        [where('positionId', '==', user.positionId)]
      );
    } else if (temporaryAccess.length > 0 && db) {
      const dcIds = Array.from(new Set(temporaryAccess.map((g) => g.dcId)));
      const fetched: JobDescription[] = [];
      for (const dcId of dcIds.slice(0, 10)) {
        try {
          const snap = await getDoc(doc(db, 'jobDescriptions', dcId));
          if (snap.exists()) {
            fetched.push(
              hydrateDomainDoc<JobDescription & Record<string, unknown>>(
                snap.id,
                snap.data() as Record<string, unknown>
              )
            );
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `jobDescriptions/${dcId}`);
        }
      }
      jobDescriptions = fetched;
    }
    return { ...base, employees, temporaryAccess, jobDescriptions };
  }

  return base;
}

async function commitBatchedCreates(
  collectionName: string,
  items: Array<{ id: string; payload: Record<string, unknown> }>
): Promise<void> {
  if (!db || items.length === 0) return;
  const CHUNK_SIZE = 350;
  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.set(doc(db, collectionName, item.id), item.payload);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, collectionName);
    }
  }
}

export async function seedInitialCatalogToCloud(adminUser: UserProfile): Promise<AppState> {
  if (!db || !auth?.currentUser) {
    throw new Error('Debe iniciar sesión con Firebase Cloud para inicializar la base de datos.');
  }
  const nowTs = serverTimestamp();

  // Phase 1: Gerencias (parent of positions, employees, jobDescriptions, history)
  await commitBatchedCreates(
    'gerencias',
    INITIAL_GERENCIAS.map((g) => ({
      id: g.id,
      payload: toFirestoreCreatePayload('gerencias', g as unknown as Record<string, unknown>, nowTs),
    }))
  );

  // Phase 2: Positions (parent of employees, jobDescriptions)
  await commitBatchedCreates(
    'positions',
    INITIAL_POSITIONS.map((p) => ({
      id: p.id,
      payload: toFirestoreCreatePayload('positions', p as unknown as Record<string, unknown>, nowTs),
    }))
  );

  // Phase 3: Employees & Job Descriptions
  await commitBatchedCreates(
    'employees',
    INITIAL_EMPLOYEES.map((e) => ({
      id: e.id,
      payload: toFirestoreCreatePayload('employees', e as unknown as Record<string, unknown>, nowTs),
    }))
  );
  await commitBatchedCreates(
    'jobDescriptions',
    INITIAL_JOB_DESCRIPTIONS.map((dc) => ({
      id: dc.id,
      payload: toFirestoreCreatePayload('jobDescriptions', dc as unknown as Record<string, unknown>, nowTs),
    }))
  );

  // Phase 4: Temporary Access, History Repositories, Audit Logs
  await commitBatchedCreates(
    'temporaryAccess',
    INITIAL_TEMP_ACCESS.map((grant) => ({
      id: grant.id,
      payload: toFirestoreCreatePayload('temporaryAccess', grant as unknown as Record<string, unknown>, nowTs, {
        extraFields: {
          grantedByUid: adminUser.uid,
          expiresAtTimestamp: Timestamp.fromDate(new Date(grant.expiresAt)),
        },
      }),
    }))
  );
  await commitBatchedCreates(
    'orgChartHistory',
    INITIAL_ORG_HISTORY.map((item) => ({
      id: item.id,
      payload: toFirestoreCreatePayload('orgChartHistory', item as unknown as Record<string, unknown>, nowTs, {
        appendOnly: true,
      }),
    }))
  );
  await commitBatchedCreates(
    'dcHistory',
    INITIAL_DC_HISTORY.map((item) => ({
      id: item.id,
      payload: toFirestoreCreatePayload('dcHistory', item as unknown as Record<string, unknown>, nowTs, {
        appendOnly: true,
      }),
    }))
  );
  await commitBatchedCreates(
    'auditLogs',
    INITIAL_AUDIT_LOGS.map((entry) => ({
      id: entry.id,
      payload: toFirestoreCreatePayload('auditLogs', entry as unknown as Record<string, unknown>, nowTs, {
        appendOnly: true,
        extraFields: { actorUid: adminUser.uid },
      }),
    }))
  );

  return loadRoleScopedCollections(adminUser, 'firebase');
}

export async function createCloudDocument<T extends object>(
  collectionName: keyof AppState,
  docId: string,
  data: T,
  mode: SessionMode,
  opts?: { appendOnly?: boolean; extraFields?: Record<string, unknown> }
): Promise<void> {
  if (mode !== 'firebase' || !isFirebaseConfigured || !db || !auth?.currentUser) return;
  const safeId = sanitizeFirestoreId(docId);
  const path = `${collectionName}/${safeId}`;
  const payload = toFirestoreCreatePayload(
    collectionName,
    { ...(data as Record<string, unknown>), id: safeId },
    serverTimestamp(),
    opts
  );
  try {
    await setDoc(doc(db, collectionName, safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudDocument(
  collectionName: keyof AppState | 'users',
  docId: string,
  partialData: Record<string, unknown>,
  mode: SessionMode
): Promise<void> {
  if (mode !== 'firebase' || !isFirebaseConfigured || !db || !auth?.currentUser) return;
  const safeId = sanitizeFirestoreId(docId);
  const path = `${collectionName}/${safeId}`;
  const payload = toFirestoreUpdatePayload(collectionName, partialData, serverTimestamp());
  try {
    await updateDoc(doc(db, collectionName, safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function appendAuditLogToCloud(
  logEntry: AuditLogEntry,
  mode: SessionMode
): Promise<void> {
  if (mode !== 'firebase' || !isFirebaseConfigured || !db || !auth?.currentUser) return;
  const safeId = sanitizeFirestoreId(logEntry.id, 'aud');
  const path = `auditLogs/${safeId}`;
  const payload = toFirestoreCreatePayload(
    'auditLogs',
    { ...logEntry, id: safeId } as unknown as Record<string, unknown>,
    serverTimestamp(),
    {
      appendOnly: true,
      extraFields: { actorUid: auth.currentUser.uid },
    }
  );
  try {
    await setDoc(doc(db, 'auditLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistDatabaseSyncToCloud(
  params: {
    updatedGerencias: Gerencia[];
    newPositions: Position[];
    updatedEmployees: Employee[];
    newHires: Employee[];
    newOrgArchives: OrgChartHistoryItem[];
  },
  mode: SessionMode
): Promise<void> {
  if (mode !== 'firebase' || !isFirebaseConfigured || !db || !auth?.currentUser) return;
  const nowTs = serverTimestamp();

  // 1. Update touched gerencias
  for (const g of params.updatedGerencias) {
    await updateCloudDocument(
      'gerencias',
      g.id,
      {
        version: g.version,
        fullCode: g.fullCode,
        status: g.status,
        lastUpdated: g.lastUpdated,
        managerValidation: g.managerValidation,
        ghApproval: g.ghApproval ?? null,
      },
      mode
    );
  }

  // 2. Create new positions
  await commitBatchedCreates(
    'positions',
    params.newPositions.map((p) => ({
      id: sanitizeFirestoreId(p.id, 'pos'),
      payload: toFirestoreCreatePayload('positions', p as unknown as Record<string, unknown>, nowTs),
    }))
  );

  // 3. Create new hires & update existing employees
  await commitBatchedCreates(
    'employees',
    params.newHires.map((e) => ({
      id: sanitizeFirestoreId(e.id, 'emp'),
      payload: toFirestoreCreatePayload('employees', e as unknown as Record<string, unknown>, nowTs),
    }))
  );

  for (const emp of params.updatedEmployees) {
    await updateCloudDocument(
      'employees',
      emp.id,
      {
        positionId: emp.positionId,
        gerenciaId: emp.gerenciaId,
        gerenciaDpto: emp.gerenciaDpto ?? null,
        fullName: emp.fullName,
        email: emp.email,
        bandaSG: emp.bandaSG ?? null,
        nivelLLS: emp.nivelLLS ?? null,
        localidad: emp.localidad ?? null,
        movedPosition: emp.movedPosition ?? false,
      },
      mode
    );
  }

  // 4. Append immutable org chart history archives
  await commitBatchedCreates(
    'orgChartHistory',
    params.newOrgArchives.map((h) => ({
      id: sanitizeFirestoreId(h.id, 'orghist'),
      payload: toFirestoreCreatePayload('orgChartHistory', h as unknown as Record<string, unknown>, nowTs, {
        appendOnly: true,
      }),
    }))
  );
}

export async function listCloudUsers(): Promise<UserProfile[]> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) return [];
  return queryCollectionBounded<UserProfile & Record<string, unknown>>('users', [], 100);
}

export async function updateCloudUserRole(
  targetUid: string,
  updates: { role: RoleId; gerenciaId: string | null; title?: string }
): Promise<void> {
  await updateCloudDocument(
    'users',
    targetUid,
    {
      role: updates.role,
      gerenciaId: updates.gerenciaId,
      ...(updates.title ? { title: updates.title } : {}),
    },
    'firebase'
  );
}

export async function uploadSignatureImage(
  uid: string,
  entityId: string,
  dataUrl: string,
  mode: SessionMode
): Promise<string> {
  if (mode === 'firebase' && isFirebaseConfigured && storage && auth?.currentUser) {
    try {
      const storageRef = ref(storage, `signatures/${uid}/${entityId}_${Date.now()}.png`);
      await uploadString(storageRef, dataUrl, 'data_url');
      return await getDownloadURL(storageRef);
    } catch (err) {
      console.warn('Firebase Storage fallback para firma:', err);
    }
  }
  return dataUrl;
}
