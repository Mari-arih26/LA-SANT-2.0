/**
 * Capa de servicios Firebase (Authentication, Cloud Firestore, Firebase Storage)
 * con respaldo automático local persistente cuando las variables VITE_FIREBASE_* no están definidas.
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
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  writeBatch,
  query,
  where,
  limit,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured, getSecondaryAuth } from '../firebase/config';
import type {
  AppState,
  AuditLogEntry,
  NewUserAccountInput,
  UserProfile,
} from '../types/hr';
import {
  DEMO_USERS,
  INITIAL_GERENCIAS,
  INITIAL_POSITIONS,
  INITIAL_EMPLOYEES,
  INITIAL_JOB_DESCRIPTIONS,
  INITIAL_SMART_OBJECTIVES,
  INITIAL_TEMP_ACCESS,
  INITIAL_ORG_HISTORY,
  INITIAL_DC_HISTORY,
  INITIAL_AUDIT_LOGS,
} from '../data/seedData';

const STORAGE_KEY = 'lasante_gh_state_v2';
const SESSION_KEY = 'lasante_gh_session_v2';
const LOCAL_PASSWORDS_KEY = 'lasante_gh_local_pwds_v1';

const INITIAL_USERS: UserProfile[] = DEMO_USERS.map(({ password: _pwd, ...rest }) => ({
  ...rest,
  active: true,
  createdAt: '2026-01-15T09:00:00.000Z',
}));

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Credenciales inválidas. Verifique su correo corporativo y contraseña.';
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/user-disabled':
      return 'Esta cuenta ha sido deshabilitada en el sistema de autenticación.';
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta registrada con ese correo electrónico.';
    case 'auth/weak-password':
      return 'La contraseña es demasiado débil. Use al menos 8 caracteres combinando letras y números.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. Espere unos minutos o solicite restablecer su contraseña.';
    case 'auth/network-request-failed':
      return 'No se pudo conectar con el servidor de autenticación. Verifique su conexión a internet.';
    case 'permission-denied':
      return 'Permisos insuficientes en Cloud Firestore. Verifique las reglas de seguridad RBAC.';
    default:
      return err instanceof Error ? err.message : 'Ocurrió un error al autenticar la solicitud.';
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
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.gerencias) && Array.isArray(parsed.positions)) {
        return {
          ...parsed,
          users:
            Array.isArray(parsed.users) && parsed.users.length > 0
              ? parsed.users
              : INITIAL_USERS,
          smartObjectives:
            Array.isArray(parsed.smartObjectives) && parsed.smartObjectives.length > 0
              ? parsed.smartObjectives
              : INITIAL_SMART_OBJECTIVES,
        };
      }
    }
  } catch {
    // fallback to seed
  }
  const initial: AppState = {
    users: INITIAL_USERS,
    gerencias: INITIAL_GERENCIAS,
    positions: INITIAL_POSITIONS,
    employees: INITIAL_EMPLOYEES,
    jobDescriptions: INITIAL_JOB_DESCRIPTIONS,
    smartObjectives: INITIAL_SMART_OBJECTIVES,
    temporaryAccess: INITIAL_TEMP_ACCESS,
    orgChartHistory: INITIAL_ORG_HISTORY,
    dcHistory: INITIAL_DC_HISTORY,
    auditLogs: INITIAL_AUDIT_LOGS,
  };
  saveLocalState(initial);
  return initial;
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
  localStorage.removeItem(LOCAL_PASSWORDS_KEY);
  return getInitialLocalState();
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
    if (profile.active === false) {
      if (auth) await signOut(auth);
      throw new Error('Su acceso se encuentra suspendido por Planificación y Gestión Humana.');
    }
    const resolved: UserProfile = {
      uid,
      email,
      emailVerified,
      active: true,
      ...profile,
    };
    // Actualizar última fecha de acceso de forma silenciosa
    void updateDoc(userRef, { lastLoginAt: new Date().toISOString() }).catch(() => {});
    return resolved;
  }

  // Buscar si el administrador pre-registró el perfil por correo antes del primer login
  try {
    const byEmailQ = query(collection(db, 'users'), where('email', '==', email), limit(1));
    const byEmailSnap = await getDocs(byEmailQ);
    if (!byEmailSnap.empty) {
      const preDoc = byEmailSnap.docs[0];
      const data = preDoc.data() as Omit<UserProfile, 'uid' | 'email' | 'emailVerified'>;
      if (data.active === false) {
        if (auth) await signOut(auth);
        throw new Error('Su acceso se encuentra suspendido por Planificación y Gestión Humana.');
      }
      const migrated: UserProfile = {
        ...data,
        uid,
        email,
        emailVerified,
        active: true,
        lastLoginAt: new Date().toISOString(),
      };
      await setDoc(userRef, migrated, { merge: true });
      return migrated;
    }

    // Bootstrap automático únicamente si la colección users está completamente vacía
    const anyUsers = await getDocs(query(collection(db, 'users'), limit(1)));
    if (anyUsers.empty) {
      const bootstrapAdmin: UserProfile = {
        uid,
        email,
        displayName: email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        title: 'Administrador Inicial — Planificación, Compensación y Nómina',
        role: 'admin_planificacion',
        gerenciaId: null,
        sede: 'PLANTA BOLEITA — Caracas',
        emailVerified,
        active: true,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      await setDoc(userRef, bootstrapAdmin);
      return bootstrapAdmin;
    }
  } catch (innerErr) {
    if (innerErr instanceof Error && innerErr.message.includes('suspendido')) {
      throw innerErr;
    }
    // Si las reglas Firestore bloquean listado para usuarios sin perfil, continuar al mensaje claro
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
  if (foundUser.active === false) {
    throw new Error('Su acceso se encuentra suspendido por Planificación y Gestión Humana.');
  }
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
  email: string
): Promise<{ mode: 'firebase' | 'demo'; message: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Ingrese un correo electrónico corporativo válido.');
  }
  if (isFirebaseConfigured && auth) {
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return {
        mode: 'firebase',
        message: `Se envió el enlace oficial de restablecimiento a ${cleanEmail}. Revise su bandeja corporativa.`,
      };
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }
  const state = getInitialLocalState();
  const exists = state.users.some((u) => u.email.toLowerCase() === cleanEmail);
  if (!exists) {
    throw new Error('No se encontró una cuenta corporativa registrada con ese correo electrónico.');
  }
  return {
    mode: 'demo',
    message: `Correo de recuperación y verificación despachado a ${cleanEmail}. (Clave por defecto: LaSante2026!).`,
  };
}

export async function sendVerificationLink(): Promise<string> {
  if (isFirebaseConfigured && auth?.currentUser) {
    try {
      await sendEmailVerification(auth.currentUser);
      return 'Enlace de verificación enviado a tu correo corporativo.';
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }
  return 'Cuenta verificada institucionalmente en el directorio de Laboratorios La Santé.';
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
    const fresh = state.users.find((u) => u.uid === parsed.uid);
    if (fresh && fresh.active === false) {
      localStorage.removeItem(SESSION_KEY);
      callback(null);
    } else {
      callback(fresh ?? parsed);
    }
  } catch {
    callback(null);
  }
  return () => {};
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
      const profile: UserProfile = {
        uid,
        email: cleanEmail,
        displayName: input.displayName.trim(),
        title: input.title.trim() || 'Colaborador Laboratorios La Santé',
        role: input.role,
        gerenciaId: input.gerenciaId || null,
        employeeId: input.employeeId,
        positionId: input.positionId,
        sede: input.sede?.trim() || 'PLANTA BOLEITA — Caracas',
        emailVerified: false,
        active: true,
        createdAt: now,
        updatedAt: now,
      };
      // Guardar perfil RBAC usando el Firestore del Administrador autenticado
      await setDoc(doc(db, 'users', uid), profile);
      // Enviar enlace de restablecimiento para que defina su clave personal si se solicitó
      if (input.sendResetEmail && auth) {
        await sendPasswordResetEmail(auth, cleanEmail).catch(() => {});
      }
      await signOut(secondaryAuth);
      return profile;
    } catch (err) {
      await signOut(secondaryAuth).catch(() => {});
      throw new Error(mapFirebaseAuthError(err));
    }
  }

  // Modo local persistente
  const state = getInitialLocalState();
  if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    throw new Error('Ya existe un usuario registrado con ese correo electrónico.');
  }
  const uid = `usr-${Date.now()}`;
  saveLocalPassword(cleanEmail, input.password);
  return {
    uid,
    email: cleanEmail,
    displayName: input.displayName.trim(),
    title: input.title.trim() || 'Colaborador Laboratorios La Santé',
    role: input.role,
    gerenciaId: input.gerenciaId || null,
    employeeId: input.employeeId,
    positionId: input.positionId,
    sede: input.sede?.trim() || 'PLANTA BOLEITA — Caracas',
    emailVerified: true,
    active: true,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateUserAccessProfile(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'title' | 'role' | 'gerenciaId' | 'employeeId' | 'sede' | 'active'>>
): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(
        doc(db, 'users', uid),
        { ...updates, updatedAt: new Date().toISOString() },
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
  const colNames: Array<keyof AppState> = [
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
  ];

  const fetchOne = async (name: keyof AppState): Promise<[keyof AppState, unknown[]]> => {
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
      // Según las reglas RBAC, algunos roles no leen colecciones restringidas
      return [name, []];
    }
  };

  const entries = await Promise.all(colNames.map((name) => fetchOne(name)));
  const loaded = Object.fromEntries(entries) as Record<keyof AppState, unknown[]>;

  const state = loaded as unknown as AppState;
  // Si Firestore todavía no tiene datos organizacionales sembrados, combinar con catálogo base local para vista operativa
  if (state.gerencias.length === 0 && state.positions.length === 0) {
    return {
      ...localFallback,
      users: state.users.length > 0 ? state.users : localFallback.users,
    };
  }
  return state;
}

/**
 * Carga masiva controlada (writeBatch) de la estructura inicial hacia Cloud Firestore.
 * Útil la primera vez que el Administrador conecta un proyecto Firebase nuevo.
 */
export async function seedInitialDataToFirestore(
  state: AppState
): Promise<{ totalDocs: number }> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('La conexión a Firebase no está activa en este entorno.');
  }
  const firestore = db;
  const collectionsToSeed: Array<{ name: keyof AppState; items: Array<{ id?: string; uid?: string }> }> = [
    { name: 'gerencias', items: state.gerencias },
    { name: 'positions', items: state.positions },
    { name: 'employees', items: state.employees },
    { name: 'jobDescriptions', items: state.jobDescriptions },
    { name: 'smartObjectives', items: state.smartObjectives },
    { name: 'temporaryAccess', items: state.temporaryAccess },
    { name: 'orgChartHistory', items: state.orgChartHistory },
    { name: 'dcHistory', items: state.dcHistory },
    { name: 'auditLogs', items: state.auditLogs },
  ];

  let totalDocs = 0;
  let batch = writeBatch(firestore);
  let batchOps = 0;

  for (const group of collectionsToSeed) {
    for (const item of group.items) {
      const docId = item.id ?? item.uid;
      if (!docId) continue;
      batch.set(doc(firestore, group.name, docId), item, { merge: true });
      batchOps += 1;
      totalDocs += 1;
      if (batchOps >= 400) {
        await batch.commit();
        batch = writeBatch(firestore);
        batchOps = 0;
      }
    }
  }

  if (batchOps > 0) {
    await batch.commit();
  }
  return { totalDocs };
}

export async function persistDocument<T extends object>(
  collectionName: keyof AppState | 'users',
  docId: string,
  data: T | undefined
): Promise<void> {
  if (isFirebaseConfigured && db && data) {
    try {
      await setDoc(doc(db, collectionName, docId), data, { merge: true });
    } catch (err) {
      console.warn(`Firestore write fallback (${collectionName}/${docId}):`, err);
    }
  }
}

export async function updateFirestoreDoc(
  collectionName: keyof AppState,
  docId: string,
  partialData: Record<string, unknown>
): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, collectionName, docId), partialData);
    } catch (err) {
      console.warn(`Firestore update fallback (${collectionName}/${docId}):`, err);
    }
  }
}

export async function deleteFirestoreDoc(
  collectionName: keyof AppState,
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
      await addDoc(collection(db, 'auditLogs'), logEntry);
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

        // Mantener transparencia como PNG compacto si pesa <= 95 KB (ideal para firmas trazadas o PNG transparentes)
        const pngOut = canvas.toDataURL('image/png');
        if (pngOut.length <= 95_000) {
          resolve(pngOut);
          return;
        }

        // Si es una foto/escaneo grande (JPG o PNG denso), escalar ligeramente y comprimir en JPEG limpio sobre blanco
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

