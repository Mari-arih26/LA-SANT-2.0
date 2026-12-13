/**
 * Capa de servicios Firebase (Authentication, Cloud Firestore, Firebase Storage)
 * con respaldo automático en Modo Demostración Local Persistente (localStorage).
 */

import {
  signInWithEmailAndPassword,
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
  addDoc,
} from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { auth, db, storage, isFirebaseConfigured } from '../firebase/config';
import type { AppState, AuditLogEntry, UserProfile } from '../types/hr';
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

export function getInitialLocalState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.gerencias) && Array.isArray(parsed.positions)) {
        return {
          ...parsed,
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
  return getInitialLocalState();
}

export async function loginWithEmail(email: string, password: string): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase();
  if (isFirebaseConfigured && auth && db) {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const profileSnap = await getDoc(doc(db, 'users', cred.user.uid));
    if (!profileSnap.exists()) {
      throw new Error('Tu usuario autenticado no tiene perfil de rol asignado en la plataforma.');
    }
    const profile = profileSnap.data() as Omit<UserProfile, 'uid' | 'email' | 'emailVerified'>;
    return {
      uid: cred.user.uid,
      email: cred.user.email ?? cleanEmail,
      emailVerified: cred.user.emailVerified,
      ...profile,
    };
  }

  const found = DEMO_USERS.find(
    (u) => u.email.toLowerCase() === cleanEmail && u.password === password
  );
  if (!found) {
    throw new Error('Credenciales inválidas. Verifique su correo corporativo @lasante.com.ve y contraseña.');
  }
  const { password: _pwd, ...sessionUser } = found;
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
    await sendPasswordResetEmail(auth, cleanEmail);
    return {
      mode: 'firebase',
      message: `Se envió el enlace oficial de restablecimiento a ${cleanEmail}. Revise su bandeja corporativa.`,
    };
  }
  const exists = DEMO_USERS.some((u) => u.email.toLowerCase() === cleanEmail);
  if (!exists) {
    throw new Error('No se encontró una cuenta corporativa registrada con ese correo electrónico.');
  }
  return {
    mode: 'demo',
    message: `Correo de recuperación y verificación despachado a ${cleanEmail}. (Clave de acceso: LaSante2026!).`,
  };
}

export async function sendVerificationLink(): Promise<string> {
  if (isFirebaseConfigured && auth?.currentUser) {
    await sendEmailVerification(auth.currentUser);
    return 'Enlace de verificación enviado a tu correo corporativo.';
  }
  return 'Cuenta verificada institucionalmente en el directorio de Laboratorios La Santé.';
}

export function restoreSavedSession(callback: (user: UserProfile | null) => void): Unsubscribe {
  if (isFirebaseConfigured && auth && db) {
    const firestore = db;
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        callback(null);
        return;
      }
      try {
        const snap = await getDoc(doc(firestore, 'users', fbUser.uid));
        if (snap.exists()) {
          const data = snap.data() as Omit<UserProfile, 'uid' | 'email' | 'emailVerified'>;
          callback({
            uid: fbUser.uid,
            email: fbUser.email ?? '',
            emailVerified: fbUser.emailVerified,
            ...data,
          });
        } else {
          callback(null);
        }
      } catch {
        callback(null);
      }
    });
  }

  try {
    const raw = localStorage.getItem(SESSION_KEY);
    callback(raw ? (JSON.parse(raw) as UserProfile) : null);
  } catch {
    callback(null);
  }
  return () => {};
}

export async function loadAllCollections(): Promise<AppState> {
  if (!isFirebaseConfigured || !db) {
    return getInitialLocalState();
  }
  const firestore = db;
  const colNames: Array<keyof AppState> = [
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

  const loaded = {} as Record<keyof AppState, unknown[]>;
  for (const name of colNames) {
    const snap = await getDocs(collection(firestore, name));
    loaded[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  const state = loaded as unknown as AppState;
  if (state.gerencias.length === 0) {
    return getInitialLocalState();
  }
  return state;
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

export async function appendAuditLogToCloud(logEntry: AuditLogEntry): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      await addDoc(collection(db, 'auditLogs'), logEntry);
    } catch (err) {
      console.warn('Firestore auditLog fallback:', err);
    }
  }
}

export async function uploadSignatureImage(
  uid: string,
  entityId: string,
  dataUrl: string
): Promise<string> {
  if (isFirebaseConfigured && storage) {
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
