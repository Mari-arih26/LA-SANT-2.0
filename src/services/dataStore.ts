/**
 * Capa de servicios Firebase (Authentication + Cloud Firestore — Plan Spark sin Storage)
 * con respaldo local limpio para demostración desde cero.
 */

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  onAuthStateChanged,
  type Unsubscribe,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  writeBatch,
  query,
  where,
  limit,
  type Query,
  type DocumentData,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured, getSecondaryAuth } from '../firebase/config';
import { isUserAccessExpired, ROLE_META } from '../utils/rbac';
import {
  buildCorporateEmailTemplate,
  getPublicAppUrl,
  sendBrandedEmailIfConfigured,
} from './emailTemplateService';
import type {
  ActiveAuditSession,
  AppState,
  AuditLogEntry,
  NewUserAccountInput,
  UserProfile,
} from '../types/hr';
import { DEMO_USERS } from '../data/seedData';

const STORAGE_KEY = 'lasante_gh_state_v3_clean';
const SESSION_KEY = 'lasante_gh_session_v3';
const LOCAL_PASSWORDS_KEY = 'lasante_gh_local_pwds_v3';

// Estado inicial en blanco para demostración desde cero: conserva únicamente la cuenta Administradora
const ADMIN_ONLY_LOCAL_USERS: UserProfile[] = DEMO_USERS.filter(
  (u) => u.role === 'admin_planificacion'
).map(({ password: _pwd, ...rest }) => ({
  ...rest,
  active: true,
  userType: 'interno',
  createdAt: '2026-01-15T09:00:00.000Z',
}));

export function createBlankAppState(users: UserProfile[] = ADMIN_ONLY_LOCAL_USERS): AppState {
  return {
    users,
    gerencias: [],
    positions: [],
    employees: [],
    jobDescriptions: [],
    smartObjectives: [],
    temporaryAccess: [],
    orgChartHistory: [],
    dcHistory: [],
    auditLogs: [],
    activeAudit: null,
    auditReports: [],
    notifications: [],
    messages: [],
  };
}

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Credenciales inválidas. Verifique su correo corporativo y contraseña.';
    case 'auth/user-not-found':
      return 'No existe una cuenta registrada con ese correo electrónico.';
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/user-disabled':
      return 'Esta cuenta ha sido deshabilitada en el sistema de autenticación.';
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta registrada con ese correo electrónico.';
    case 'auth/weak-password':
      return 'La contraseña es demasiado débil. Use al menos 8 caracteres combinando letras y números.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. Espere unos minutos antes de volver a intentar.';
    case 'auth/network-request-failed':
      return 'No se pudo conectar con el servidor de autenticación. Verifique su conexión a internet.';
    case 'permission-denied':
      return 'Permisos insuficientes en Cloud Firestore. Verifique las reglas de seguridad RBAC.';
    default:
      return err instanceof Error ? err.message : 'Ocurrió un error al procesar la solicitud.';
  }
}

function getLocalPasswordMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LOCAL_PASSWORDS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, string>;
  } catch {
    // ignore
  }
  const defaults: Record<string, string> = {};
  for (const u of DEMO_USERS) {
    defaults[u.email.toLowerCase()] = u.password;
  }
  return defaults;
}

function saveLocalPassword(email: string, password: string): void {
  try {
    const map = getLocalPasswordMap();
    map[email.toLowerCase()] = password;
    localStorage.setItem(LOCAL_PASSWORDS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getInitialLocalState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (parsed && Array.isArray(parsed.gerencias) && Array.isArray(parsed.positions)) {
        return {
          ...createBlankAppState(),
          ...parsed,
          users:
            Array.isArray(parsed.users) && parsed.users.length > 0
              ? parsed.users
              : ADMIN_ONLY_LOCAL_USERS,
          activeAudit: parsed.activeAudit ?? null,
          auditReports: Array.isArray(parsed.auditReports) ? parsed.auditReports : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        };
      }
    }
  } catch {
    // fallback to clean state
  }
  const blank = createBlankAppState(ADMIN_ONLY_LOCAL_USERS);
  saveLocalState(blank);
  return blank;
}

export function saveLocalState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('No se pudo persistir en localStorage:', err);
  }
}

export function resetLocalDemoState(preserveUsers?: UserProfile[]): AppState {
  localStorage.removeItem(STORAGE_KEY);
  const blank = createBlankAppState(preserveUsers && preserveUsers.length > 0 ? preserveUsers : ADMIN_ONLY_LOCAL_USERS);
  saveLocalState(blank);
  return blank;
}

function assertUserAccessAllowed(profile: UserProfile): void {
  if (profile.active === false) {
    throw new Error('Su acceso se encuentra suspendido por Planificación y Gestión Humana.');
  }
  if (isUserAccessExpired(profile.accessExpiresAt)) {
    throw new Error(
      profile.role === 'auditor_sgc'
        ? 'Período de auditoría finalizado. Tu acceso temporal expiró; solicita una renovación a Planificación y Gestión Humana.'
        : 'Tu vigencia de acceso temporal ha finalizado. Contacta a Planificación y Gestión Humana.'
    );
  }
}

async function resolveOrBootstrapFirebaseProfile(
  uid: string,
  email: string,
  emailVerified: boolean
): Promise<UserProfile> {
  if (!db) {
    throw new Error('Base de datos no disponible.');
  }
  const userRef = doc(db, 'users', uid);
  const profileSnap = await getDoc(userRef);

  if (profileSnap.exists()) {
    const profile = profileSnap.data() as Omit<UserProfile, 'uid' | 'email' | 'emailVerified'>;
    const resolved: UserProfile = {
      uid,
      email,
      emailVerified,
      active: true,
      ...profile,
    };
    try {
      assertUserAccessAllowed(resolved);
    } catch (err) {
      if (auth) await signOut(auth);
      throw err;
    }
    void updateDoc(userRef, { lastLoginAt: new Date().toISOString() }).catch(() => {});
    return resolved;
  }

  try {
    const byEmailQ = query(collection(db, 'users'), where('email', '==', email), limit(1));
    const byEmailSnap = await getDocs(byEmailQ);
    if (!byEmailSnap.empty) {
      const preDoc = byEmailSnap.docs[0];
      const data = preDoc.data() as Omit<UserProfile, 'uid' | 'email' | 'emailVerified'>;
      const migrated: UserProfile = {
        ...data,
        uid,
        email,
        emailVerified,
        active: data.active ?? true,
        lastLoginAt: new Date().toISOString(),
      };
      try {
        assertUserAccessAllowed(migrated);
      } catch (err) {
        if (auth) await signOut(auth);
        throw err;
      }
      await setDoc(userRef, migrated, { merge: true });
      return migrated;
    }

    const anyUsers = await getDocs(query(collection(db, 'users'), limit(1)));
    if (anyUsers.empty) {
      const bootstrapAdmin: UserProfile = {
        uid,
        email,
        displayName: email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        title: 'Administrador · Planificación, Compensación y Nómina',
        role: 'admin_planificacion',
        gerenciaId: null,
        sede: 'PLANTA BOLEITA · Caracas',
        userType: 'interno',
        emailVerified,
        active: true,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      await setDoc(userRef, bootstrapAdmin);
      return bootstrapAdmin;
    }
  } catch (innerErr) {
    if (
      innerErr instanceof Error &&
      (innerErr.message.includes('suspendido') || innerErr.message.includes('finalizado'))
    ) {
      throw innerErr;
    }
  }

  if (auth) await signOut(auth);
  throw new Error(
    `Tu usuario (${email}) está autenticado, pero aún no tiene un perfil RBAC asignado en la colección users/${uid}. Solicita a Planificación y Gestión Humana que habilite tu rol.`
  );
}

export async function loginWithEmail(email: string, password: string): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase();
  if (isFirebaseConfigured && auth && db) {
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      return await resolveOrBootstrapFirebaseProfile(
        cred.user.uid,
        cred.user.email ?? cleanEmail,
        cred.user.emailVerified
      );
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }

  const state = getInitialLocalState();
  const pwdMap = getLocalPasswordMap();
  const foundUser = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
  const expectedPwd = pwdMap[cleanEmail];
  if (!foundUser || !expectedPwd || expectedPwd !== password) {
    throw new Error('Credenciales inválidas. Verifique su correo corporativo y contraseña.');
  }
  assertUserAccessAllowed(foundUser);
  const sessionUser: UserProfile = { ...foundUser, lastLoginAt: new Date().toISOString() };
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
  return sessionUser;
}

export async function logoutSession(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
  }
  localStorage.removeItem(SESSION_KEY);
}

export async function requestPasswordReset(
  email: string,
  recipientName?: string
): Promise<{ mode: 'firebase' | 'demo'; message: string; brandedEmailSent?: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Ingrese un correo electrónico válido (ej. usuario@lasante.com.ve).');
  }
  const appUrl = getPublicAppUrl();
  const actionCodeSettings = {
    url: appUrl,
    handleCodeInApp: false,
  };
  const brandedTemplate = buildCorporateEmailTemplate({
    kind: 'password_reset',
    recipientName: recipientName || cleanEmail.split('@')[0],
    recipientEmail: cleanEmail,
    appUrl,
  });

  if (isFirebaseConfigured && auth) {
    try {
      await sendPasswordResetEmail(auth, cleanEmail, actionCodeSettings);
      const brandedRes = await sendBrandedEmailIfConfigured(brandedTemplate);
      return {
        mode: 'firebase',
        brandedEmailSent: brandedRes.sent,
        message: `Se envió un correo de verificación y restablecimiento de contraseña a ${cleanEmail} con enlace directo de retorno a ${appUrl}. Revise su bandeja de entrada y spam.`,
      };
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }
  const state = getInitialLocalState();
  const exists = state.users.some((u) => u.email.toLowerCase() === cleanEmail);
  if (!exists) {
    throw new Error('No se encontró una cuenta registrada con ese correo electrónico.');
  }
  return {
    mode: 'demo',
    brandedEmailSent: false,
    message: `Se envió un correo de recuperación a ${cleanEmail} con acceso directo a ${appUrl}.`,
  };
}

export async function sendVerificationLink(): Promise<string> {
  if (isFirebaseConfigured && auth?.currentUser) {
    try {
      await sendEmailVerification(auth.currentUser, {
        url: getPublicAppUrl(),
        handleCodeInApp: false,
      });
      return 'Enlace de verificación enviado a tu correo corporativo.';
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }
  return 'Cuenta verificada en el directorio de Laboratorios La Santé.';
}

export function restoreSavedSession(callback: (user: UserProfile | null) => void): Unsubscribe {
  if (isFirebaseConfigured && auth && db) {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        callback(null);
        return;
      }
      try {
        const profile = await resolveOrBootstrapFirebaseProfile(
          fbUser.uid,
          fbUser.email ?? '',
          fbUser.emailVerified
        );
        callback(profile);
      } catch {
        callback(null);
      }
    });
  }

  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) {
      callback(null);
      return () => {};
    }
    const parsed = JSON.parse(raw) as UserProfile;
    const state = getInitialLocalState();
    const fresh = state.users.find((u) => u.uid === parsed.uid) ?? parsed;
    try {
      assertUserAccessAllowed(fresh);
      callback(fresh);
    } catch {
      localStorage.removeItem(SESSION_KEY);
      callback(null);
    }
  } catch {
    callback(null);
  }
  return () => {};
}

/**
 * Elimina recursivamente propiedades con valor `undefined` porque Cloud Firestore
 * rechaza documentos que contengan campos `undefined`.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = stripUndefined(v);
      }
    }
    return cleaned as T;
  }
  return value;
}

/**
 * Crea una cuenta de usuario real en Firebase Authentication (usando instancia secundaria
 * para NO cerrar la sesión del administrador) y guarda su perfil RBAC en Cloud Firestore.
 */
export async function provisionUserAccount(input: NewUserAccountInput): Promise<UserProfile> {
  const cleanEmail = input.email.trim().toLowerCase();
  const now = new Date().toISOString();

  if (isFirebaseConfigured && db) {
    const secondaryAuth = getSecondaryAuth();
    if (!secondaryAuth) {
      throw new Error('No se pudo inicializar el servicio de aprovisionamiento de cuentas.');
    }
    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, input.password);
      const uid = cred.user.uid;
      const profile: UserProfile = stripUndefined({
        uid,
        email: cleanEmail,
        displayName: input.displayName.trim(),
        title: input.title.trim() || 'Colaborador Laboratorios La Santé',
        role: input.role,
        gerenciaId: input.gerenciaId || null,
        employeeId: input.employeeId,
        positionId: input.positionId,
        sede: input.sede?.trim() || 'PLANTA BOLEITA · Caracas',
        userType: input.userType ?? 'interno',
        externalOrganization: input.externalOrganization?.trim() || undefined,
        accessExpiresAt: input.accessExpiresAt ?? null,
        emailVerified: false,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'users', uid), profile);
      const appUrl = getPublicAppUrl();
      if (input.sendResetEmail && auth) {
        await sendPasswordResetEmail(auth, cleanEmail, {
          url: appUrl,
          handleCodeInApp: false,
        }).catch(() => {});
      }
      const welcomeEmail = buildCorporateEmailTemplate({
        kind: 'new_user',
        recipientName: profile.displayName,
        recipientEmail: cleanEmail,
        roleLabel: ROLE_META[profile.role]?.shortLabel ?? profile.role,
        title: profile.title,
        temporaryPassword: input.password,
        accessExpiresAt: profile.accessExpiresAt,
        appUrl,
      });
      await sendBrandedEmailIfConfigured(welcomeEmail).catch(() => {});
      await signOut(secondaryAuth);
      return profile;
    } catch (err) {
      await signOut(secondaryAuth).catch(() => {});
      throw new Error(mapFirebaseAuthError(err));
    }
  }

  const state = getInitialLocalState();
  if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    throw new Error('Ya existe un usuario registrado con ese correo electrónico.');
  }
  const uid = `usr-${Date.now()}`;
  saveLocalPassword(cleanEmail, input.password);
  return stripUndefined({
    uid,
    email: cleanEmail,
    displayName: input.displayName.trim(),
    title: input.title.trim() || 'Colaborador Laboratorios La Santé',
    role: input.role,
    gerenciaId: input.gerenciaId || null,
    employeeId: input.employeeId,
    positionId: input.positionId,
    sede: input.sede?.trim() || 'PLANTA BOLEITA · Caracas',
    userType: input.userType ?? 'interno',
    externalOrganization: input.externalOrganization?.trim() || undefined,
    accessExpiresAt: input.accessExpiresAt ?? null,
    emailVerified: true,
    active: true,
    createdAt: now,
    updatedAt: now,
  });
}

export async function updateUserAccessProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'title'
      | 'role'
      | 'gerenciaId'
      | 'employeeId'
      | 'positionId'
      | 'sede'
      | 'active'
      | 'userType'
      | 'externalOrganization'
      | 'accessExpiresAt'
    >
  >
): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(
        doc(db, 'users', uid),
        stripUndefined({ ...updates, updatedAt: new Date().toISOString() }),
        { merge: true }
      );
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }
}

export async function loadAllCollections(): Promise<AppState> {
  const localFallback = getInitialLocalState();
  if (!isFirebaseConfigured || !db) {
    return localFallback;
  }
  const firestore = db;
  const colNames: Array<
    Exclude<keyof AppState, 'activeAudit'>
  > = [
    'users',
    'gerencias',
    'positions',
    'employees',
    'jobDescriptions',
    'smartObjectives',
    'temporaryAccess',
    'orgChartHistory',
    'dcHistory',
    'auditLogs',
    'auditReports',
    'notifications',
    'messages',
  ];

  const fetchOne = async (
    name: Exclude<keyof AppState, 'activeAudit'>
  ): Promise<[Exclude<keyof AppState, 'activeAudit'>, unknown[]]> => {
    try {
      const snap = await Promise.race([
        getDocs(collection(firestore, name)),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Firestore timeout')), 8000)
        ),
      ]);
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return name === 'users' ? { uid: d.id, ...data } : { id: d.id, ...data };
      });
      return [name, rows];
    } catch {
      return [name, []];
    }
  };

  const fetchActiveAudit = async (): Promise<ActiveAuditSession | null> => {
    try {
      const snap = await Promise.race([
        getDoc(doc(firestore, 'auditSessions', 'current')),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Firestore timeout')), 6000)
        ),
      ]);
      if (snap.exists()) {
        const data = snap.data() as ActiveAuditSession;
        return data.active ? data : null;
      }
      return null;
    } catch {
      return null;
    }
  };

  const [entries, activeAudit] = await Promise.all([
    Promise.all(colNames.map((name) => fetchOne(name))),
    fetchActiveAudit(),
  ]);

  const loaded = Object.fromEntries(entries) as Record<Exclude<keyof AppState, 'activeAudit'>, unknown[]>;
  return {
    ...(loaded as unknown as Omit<AppState, 'activeAudit'>),
    activeAudit,
  };
}

/**
 * Suscripción en tiempo real (`onSnapshot`) estrictamente acotada por rol y `firestore.rules`.
 * Evita errores `permission-denied` en consultas no filtradas y sincroniza al instante
 * cambios entre Administrador, Gerente de Área, Colaborador, Captación y Auditor.
 */
export function subscribeToRoleCollections(
  user: UserProfile,
  onStateChange: (updater: (prev: AppState) => AppState) => void,
  onReady?: () => void,
  onProfileSync?: (updatedProfile: UserProfile) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    const local = getInitialLocalState();
    onStateChange(() => local);
    onReady?.();
    return () => {};
  }

  const firestore = db;
  const unsubs: Array<() => void> = [];
  const myEmail = user.email.trim().toLowerCase();
  const isAdmin = user.role === 'admin_planificacion';
  const isCaptacion = user.role === 'admin_captacion';
  const isGerente = user.role === 'gerente_area';
  const isColab = user.role === 'colaborador';
  const isAuditor = user.role === 'auditor_sgc';

  let readyFired = false;
  let pendingInitial = 0;
  const markResolved = () => {
    pendingInitial = Math.max(0, pendingInitial - 1);
    if (!readyFired && pendingInitial === 0) {
      readyFired = true;
      onReady?.();
    }
  };

  // Fallback de seguridad para desbloquear la pantalla de carga incluso en red lenta
  const readyTimeout = setTimeout(() => {
    if (!readyFired) {
      readyFired = true;
      onReady?.();
    }
  }, 4500);

  // Inicializar estado vacío limpio antes de recibir snapshots en tiempo real
  onStateChange(() => createBlankAppState([]));

  const subscribeQueries = <T extends { id?: string; uid?: string }>(
    key: Exclude<keyof AppState, 'activeAudit'>,
    queries: Array<Query<DocumentData>>,
    idField: 'id' | 'uid' = 'id'
  ) => {
    if (queries.length === 0) {
      onStateChange((prev) => ({ ...prev, [key]: [] }));
      return;
    }

    const buckets: Array<Map<string, T>> = queries.map(() => new Map<string, T>());
    const emitMerged = () => {
      const merged = new Map<string, T>();
      for (const b of buckets) {
        b.forEach((val, docId) => merged.set(docId, val));
      }
      const rows = Array.from(merged.values());
      onStateChange((prev) => ({ ...prev, [key]: rows }));
    };

    queries.forEach((q, idx) => {
      pendingInitial += 1;
      let settled = false;
      const unsub = onSnapshot(
        q,
        (snap) => {
          const nextBucket = new Map<string, T>();
          snap.docs.forEach((d) => {
            const data = d.data();
            const item = (idField === 'uid' ? { uid: d.id, ...data } : { id: d.id, ...data }) as T;
            nextBucket.set(d.id, item);
          });
          buckets[idx] = nextBucket;
          emitMerged();
          if (!settled) {
            settled = true;
            markResolved();
          }
        },
        (err) => {
          console.warn(`[Firestore onSnapshot:${key}]`, err.code || err.message);
          if (!settled) {
            settled = true;
            markResolved();
          }
        }
      );
      unsubs.push(unsub);
    });
  };

  const subscribeDocList = <T extends { id?: string }>(
    key: Exclude<keyof AppState, 'activeAudit'>,
    docIds: string[],
    collectionName: string
  ) => {
    const cleanIds = Array.from(new Set(docIds.filter(Boolean)));
    if (cleanIds.length === 0) {
      onStateChange((prev) => ({ ...prev, [key]: [] }));
      return;
    }
    const items = new Map<string, T>();
    cleanIds.forEach((docId) => {
      pendingInitial += 1;
      let settled = false;
      const unsub = onSnapshot(
        doc(firestore, collectionName, docId),
        (snap) => {
          if (snap.exists()) {
            items.set(snap.id, { id: snap.id, ...snap.data() } as T);
          } else {
            items.delete(docId);
          }
          onStateChange((prev) => ({ ...prev, [key]: Array.from(items.values()) }));
          if (!settled) {
            settled = true;
            markResolved();
          }
        },
        (err) => {
          console.warn(`[Firestore doc:${collectionName}/${docId}]`, err.code || err.message);
          if (!settled) {
            settled = true;
            markResolved();
          }
        }
      );
      unsubs.push(unsub);
    });
  };

  // 0. Escuchar cambios en el perfil propio (si Admin asigna gerenciaId o positionId en vivo)
  const selfProfileUnsub = onSnapshot(
    doc(firestore, 'users', user.uid),
    (snap) => {
      if (!snap.exists()) return;
      const fresh = { uid: snap.id, ...(snap.data() as Omit<UserProfile, 'uid'>) };
      if (
        fresh.gerenciaId !== user.gerenciaId ||
        fresh.positionId !== user.positionId ||
        fresh.employeeId !== user.employeeId ||
        fresh.role !== user.role ||
        fresh.active !== user.active ||
        fresh.accessExpiresAt !== user.accessExpiresAt
      ) {
        onProfileSync?.(fresh);
      }
    },
    () => {}
  );
  unsubs.push(selfProfileUnsub);

  // 1. Directorio de usuarios reales (todos los usuarios activos pueden ver perfiles para mensajería/flujo real)
  subscribeQueries<UserProfile>('users', [collection(firestore, 'users')], 'uid');

  // 2. Gerencias / Organigramas
  if (isAdmin || isCaptacion || isAuditor) {
    subscribeQueries('gerencias', [collection(firestore, 'gerencias')]);
  } else if ((isGerente || isColab) && user.gerenciaId) {
    subscribeDocList('gerencias', [user.gerenciaId], 'gerencias');
  } else {
    onStateChange((prev) => ({ ...prev, gerencias: [] }));
  }

  // 3. Cargos
  if (isAdmin || isCaptacion || isAuditor) {
    subscribeQueries('positions', [collection(firestore, 'positions')]);
  } else if (isGerente && user.gerenciaId) {
    subscribeQueries('positions', [
      query(collection(firestore, 'positions'), where('gerenciaId', '==', user.gerenciaId)),
    ]);
  } else if (isColab) {
    const posQueries: Array<Query<DocumentData>> = [];
    if (user.positionId) {
      posQueries.push(query(collection(firestore, 'positions'), where('id', '==', user.positionId)));
    }
    if (user.gerenciaId) {
      posQueries.push(query(collection(firestore, 'positions'), where('gerenciaId', '==', user.gerenciaId)));
    }
    subscribeQueries('positions', posQueries);
  } else {
    onStateChange((prev) => ({ ...prev, positions: [] }));
  }

  // 4. Colaboradores (nómina)
  if (isAdmin) {
    subscribeQueries('employees', [collection(firestore, 'employees')]);
  } else if (isGerente && user.gerenciaId) {
    subscribeQueries('employees', [
      query(collection(firestore, 'employees'), where('gerenciaId', '==', user.gerenciaId)),
    ]);
  } else if (isColab) {
    const empQueries: Array<Query<DocumentData>> = [
      query(collection(firestore, 'employees'), where('email', '==', myEmail)),
    ];
    if (user.employeeId) {
      empQueries.push(query(collection(firestore, 'employees'), where('id', '==', user.employeeId)));
    }
    subscribeQueries('employees', empQueries);
  } else {
    onStateChange((prev) => ({ ...prev, employees: [] }));
  }

  // 5. Descripciones de Cargo (DC)
  if (isAdmin || isCaptacion || isAuditor) {
    subscribeQueries('jobDescriptions', [collection(firestore, 'jobDescriptions')]);
  } else if (isGerente && user.gerenciaId) {
    subscribeQueries('jobDescriptions', [
      query(collection(firestore, 'jobDescriptions'), where('gerenciaId', '==', user.gerenciaId)),
    ]);
  } else if (isColab) {
    const dcQueries: Array<Query<DocumentData>> = [];
    if (user.positionId) {
      dcQueries.push(query(collection(firestore, 'jobDescriptions'), where('positionId', '==', user.positionId)));
    }
    if (user.gerenciaId) {
      dcQueries.push(query(collection(firestore, 'jobDescriptions'), where('gerenciaId', '==', user.gerenciaId)));
    }
    subscribeQueries('jobDescriptions', dcQueries);
  } else {
    onStateChange((prev) => ({ ...prev, jobDescriptions: [] }));
  }

  // 6. Objetivos SMART
  if (isAdmin || isCaptacion) {
    subscribeQueries('smartObjectives', [collection(firestore, 'smartObjectives')]);
  } else if (isGerente && user.gerenciaId) {
    subscribeQueries('smartObjectives', [
      query(collection(firestore, 'smartObjectives'), where('gerenciaId', '==', user.gerenciaId)),
    ]);
  } else {
    onStateChange((prev) => ({ ...prev, smartObjectives: [] }));
  }

  // 7. Permisos Temporales (vinculados por UID o correo real normalizado)
  if (isAdmin) {
    subscribeQueries('temporaryAccess', [collection(firestore, 'temporaryAccess')]);
  } else {
    subscribeQueries('temporaryAccess', [
      query(collection(firestore, 'temporaryAccess'), where('targetUid', '==', user.uid)),
      query(collection(firestore, 'temporaryAccess'), where('targetEmail', '==', myEmail)),
    ]);
  }

  // 8. Notificaciones en tiempo real
  if (isAdmin) {
    subscribeQueries('notifications', [collection(firestore, 'notifications')]);
  } else {
    subscribeQueries('notifications', [
      query(collection(firestore, 'notifications'), where('recipientUid', '==', user.uid)),
      query(collection(firestore, 'notifications'), where('recipientEmail', '==', myEmail)),
    ]);
  }

  // 9. Mensajería Interna en tiempo real
  if (isAdmin) {
    subscribeQueries('messages', [collection(firestore, 'messages')]);
  } else {
    subscribeQueries('messages', [
      query(collection(firestore, 'messages'), where('senderUid', '==', user.uid)),
      query(collection(firestore, 'messages'), where('recipientUid', '==', user.uid)),
      query(collection(firestore, 'messages'), where('senderEmail', '==', myEmail)),
      query(collection(firestore, 'messages'), where('recipientEmail', '==', myEmail)),
    ]);
  }

  // 10. Repositorios históricos
  if (isAdmin || isAuditor) {
    subscribeQueries('orgChartHistory', [collection(firestore, 'orgChartHistory')]);
    subscribeQueries('dcHistory', [collection(firestore, 'dcHistory')]);
  } else if (isGerente && user.gerenciaId) {
    subscribeQueries('orgChartHistory', [
      query(collection(firestore, 'orgChartHistory'), where('gerenciaId', '==', user.gerenciaId)),
    ]);
    subscribeQueries('dcHistory', [
      query(collection(firestore, 'dcHistory'), where('gerenciaId', '==', user.gerenciaId)),
    ]);
  } else {
    onStateChange((prev) => ({ ...prev, orgChartHistory: [], dcHistory: [] }));
  }

  // 11. Auditoría (bitácora, informes y sesión activa)
  if (isAdmin || isAuditor) {
    subscribeQueries('auditLogs', [collection(firestore, 'auditLogs')]);
    subscribeQueries('auditReports', [collection(firestore, 'auditReports')]);
    pendingInitial += 1;
    let auditSettled = false;
    const auditUnsub = onSnapshot(
      doc(firestore, 'auditSessions', 'current'),
      (snap) => {
        const activeAudit =
          snap.exists() && (snap.data() as ActiveAuditSession).active
            ? (snap.data() as ActiveAuditSession)
            : null;
        onStateChange((prev) => ({ ...prev, activeAudit }));
        if (!auditSettled) {
          auditSettled = true;
          markResolved();
        }
      },
      () => {
        if (!auditSettled) {
          auditSettled = true;
          markResolved();
        }
      }
    );
    unsubs.push(auditUnsub);
  } else {
    onStateChange((prev) => ({ ...prev, auditLogs: [], auditReports: [], activeAudit: null }));
  }

  if (pendingInitial === 0 && !readyFired) {
    readyFired = true;
    onReady?.();
  }

  return () => {
    clearTimeout(readyTimeout);
    unsubs.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore cleanup errors
      }
    });
  };
}

export async function saveActiveAuditSession(session: ActiveAuditSession | null): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      if (session) {
        await setDoc(doc(db, 'auditSessions', 'current'), stripUndefined(session), { merge: true });
      } else {
        await setDoc(
          doc(db, 'auditSessions', 'current'),
          { id: 'current', active: false, endedAt: new Date().toISOString() },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn('Firestore auditSessions fallback:', err);
    }
  }
}

/**
 * Limpia todas las colecciones organizacionales en Firestore para dejar la app en blanco
 * conservando intacta la colección `users` (tu cuenta Administradora y usuarios registrados).
 */
export async function clearOrganizationalDataInFirestore(): Promise<{ deletedDocs: number }> {
  if (!isFirebaseConfigured || !db) {
    return { deletedDocs: 0 };
  }
  const firestore = db;
  const collectionsToClear = [
    'gerencias',
    'positions',
    'employees',
    'jobDescriptions',
    'smartObjectives',
    'temporaryAccess',
    'orgChartHistory',
    'dcHistory',
    'auditLogs',
    'auditReports',
    'notifications',
    'messages',
    'auditSessions',
  ];

  let deletedDocs = 0;
  for (const colName of collectionsToClear) {
    try {
      const snap = await getDocs(collection(firestore, colName));
      if (snap.empty) continue;
      let batch = writeBatch(firestore);
      let ops = 0;
      for (const d of snap.docs) {
        batch.delete(d.ref);
        ops += 1;
        deletedDocs += 1;
        if (ops >= 400) {
          await batch.commit();
          batch = writeBatch(firestore);
          ops = 0;
        }
      }
      if (ops > 0) await batch.commit();
    } catch (err) {
      console.warn(`No se pudo limpiar colección ${colName}:`, err);
    }
  }
  return { deletedDocs };
}

export async function persistDocument<T extends object>(
  collectionName: Exclude<keyof AppState, 'activeAudit'> | 'users',
  docId: string,
  data: T | undefined
): Promise<void> {
  if (isFirebaseConfigured && db && data) {
    try {
      await setDoc(doc(db, collectionName, docId), stripUndefined(data), { merge: true });
    } catch (err) {
      console.warn(`Firestore write fallback (${collectionName}/${docId}):`, err);
    }
  }
}

export async function persistDocumentsBatch(
  items: Array<{
    collectionName: Exclude<keyof AppState, 'activeAudit'> | 'users';
    docId: string;
    data: object;
  }>
): Promise<void> {
  if (!isFirebaseConfigured || !db || items.length === 0) return;
  const firestore = db;
  try {
    for (let i = 0; i < items.length; i += 400) {
      const chunk = items.slice(i, i + 400);
      const batch = writeBatch(firestore);
      for (const item of chunk) {
        batch.set(doc(firestore, item.collectionName, item.docId), stripUndefined(item.data), {
          merge: true,
        });
      }
      await batch.commit();
    }
  } catch (err) {
    console.warn('Firestore batch write fallback, retrying individually:', err);
    await Promise.all(
      items.map((item) => persistDocument(item.collectionName, item.docId, item.data))
    );
  }
}

export async function updateFirestoreDoc(
  collectionName: Exclude<keyof AppState, 'activeAudit'>,
  docId: string,
  partialData: Record<string, unknown>
): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, collectionName, docId), stripUndefined(partialData));
    } catch (err) {
      console.warn(`Firestore update fallback (${collectionName}/${docId}):`, err);
    }
  }
}

export async function deleteFirestoreDoc(
  collectionName: Exclude<keyof AppState, 'activeAudit'>,
  docId: string
): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      await deleteDoc(doc(db, collectionName, docId));
    } catch (err) {
      console.warn(`Firestore delete fallback (${collectionName}/${docId}):`, err);
    }
  }
}

export async function appendAuditLogToCloud(logEntry: AuditLogEntry): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      await addDoc(collection(db, 'auditLogs'), stripUndefined(logEntry));
    } catch (err) {
      console.warn('Firestore auditLog fallback:', err);
    }
  }
}

/**
 * Comprime firmas digitales trazadas o importadas (PNG transparente / JPG) a un
 * Data URL Base64 liviano optimizado para guardarse directamente en Cloud Firestore
 * (100 % compatible con el plan gratuito Spark sin requerir Firebase Storage).
 */
export async function compressSignatureToBase64(
  dataUrl: string,
  maxWidth = 460,
  maxHeight = 170
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return dataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width || maxWidth;
        const naturalH = img.naturalHeight || img.height || maxHeight;
        const ratio = Math.min(1, maxWidth / naturalW, maxHeight / naturalH);
        const targetW = Math.max(1, Math.round(naturalW * ratio));
        const targetH = Math.max(1, Math.round(naturalH * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const pngOut = canvas.toDataURL('image/png');
        if (pngOut.length <= 95_000) {
          resolve(pngOut);
          return;
        }

        const smallerW = Math.max(1, Math.round(targetW * 0.78));
        const smallerH = Math.max(1, Math.round(targetH * 0.78));
        const jpgCanvas = document.createElement('canvas');
        jpgCanvas.width = smallerW;
        jpgCanvas.height = smallerH;
        const jpgCtx = jpgCanvas.getContext('2d');
        if (!jpgCtx) {
          resolve(pngOut);
          return;
        }
        jpgCtx.fillStyle = '#FFFFFF';
        jpgCtx.fillRect(0, 0, smallerW, smallerH);
        jpgCtx.drawImage(img, 0, 0, smallerW, smallerH);
        resolve(jpgCanvas.toDataURL('image/jpeg', 0.8));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function uploadSignatureImage(
  _uid: string,
  _entityId: string,
  dataUrl: string
): Promise<string> {
  return compressSignatureToBase64(dataUrl);
}
