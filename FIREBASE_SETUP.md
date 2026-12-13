# Guía Técnica de Conexión a Firebase Productivo — LA-SANT-2.0 (Laboratorios La Santé C.A.)

Esta guía técnica centraliza la configuración de **Firebase Authentication**, **Cloud Firestore** y **Firebase Storage** para conectar la plataforma de Gestión Humana SGI a su proyecto productivo de Firebase.

> **Nota de diseño:** Ninguna credencial, tarjeta técnica ni guía de configuración se expone en la interfaz operativa de los usuarios finales. Toda la integración corre de forma transparente desde `src/firebase/config.ts` y `src/services/dataStore.ts`.

---

## 1. Variables de entorno requeridas (`.env.local`)

Cree un archivo `.env.local` en la raíz del proyecto (excluido automáticamente por `.gitignore`) con las claves de su aplicación web en la consola de Firebase:

```env
VITE_FIREBASE_API_KEY="AIzaSy..."
VITE_FIREBASE_AUTH_DOMAIN="la-sante-gh.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="la-sante-gh"
VITE_FIREBASE_STORAGE_BUCKET="la-sante-gh.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="123456789012"
VITE_FIREBASE_APP_ID="1:123456789012:web:abcdef123456"
```

Cuando `VITE_FIREBASE_API_KEY` y `VITE_FIREBASE_PROJECT_ID` están definidas, `isFirebaseConfigured` en `src/firebase/config.ts` activa automáticamente la conexión en vivo a Firebase.

---

## 2. Servicios de Firebase a habilitar

1. **Firebase Authentication**
   - Proveedor habilitado: **Correo electrónico y contraseña**.
   - Plantillas de correo configuradas para recuperación de contraseña y verificación de correo corporativo (`@lasante.com.ve`).
2. **Cloud Firestore**
   - Colecciones tipadas gestionadas por `src/services/dataStore.ts`:
     - `users`: perfiles RBAC por `uid` (`role`, `gerenciaId`, `displayName`, `title`, `sede`, `employeeId`, `positionId`).
     - `gerencias`: 8 gerencias oficiales, versiones `P-G-GH-013 v.3` y validaciones digitales.
     - `positions`: cargos, jerarquía `parentId`, nivel, banda SG y oferta salarial.
     - `employees`: colaboradores (esquema `Libro6.ods`) y estado de firma de DC.
     - `jobDescriptions`: Descripciones de Cargo oficiales (`E – G – GH – 015#1 v.1`), firmas digitales e historial de cambios de gerentes.
     - `smartObjectives`: Objetivos SMART formulados por gerentes, trazabilidad de autor/fecha y evaluaciones IA S-M-A-R-T.
     - `temporaryAccess`: permisos temporales con fecha de expiración y token para gerentes y colaboradores.
     - `orgChartHistory` y `dcHistory`: repositorios de versiones anteriores selladas como `OBSOLETO`.
     - `auditLogs`: bitácora inmutable de trazabilidad para auditoría SGC/SGI.
3. **Firebase Storage**
   - Ruta `signatures/{uid}/{entityId}_{timestamp}.png` para firmas digitales trazadas o importadas (PNG transparente/JPG).

---

## 3. Reglas de Seguridad RBAC Recomendadas (Firestore)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() { return request.auth != null; }
    function userRole() { return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role; }
    function isAdminPlan() { return isSignedIn() && userRole() == 'admin_planificacion'; }
    function isCaptacion() { return isSignedIn() && userRole() == 'admin_captacion'; }
    function isManager() { return isSignedIn() && userRole() == 'gerente_area'; }
    function isAuditor() { return isSignedIn() && userRole() == 'auditor_sgc'; }

    match /users/{uid} {
      allow read: if isSignedIn() && (request.auth.uid == uid || isAdminPlan());
      allow write: if isAdminPlan();
    }
    match /gerencias/{docId} {
      allow read: if isSignedIn();
      allow write: if isAdminPlan() || isManager();
    }
    match /positions/{docId} {
      allow read: if isSignedIn();
      allow write: if isAdminPlan();
    }
    match /employees/{docId} {
      allow read: if isAdminPlan() || isManager() || (isSignedIn() && resource.data.email == request.auth.token.email);
      allow write: if isAdminPlan();
    }
    match /jobDescriptions/{docId} {
      allow read: if isSignedIn();
      allow write: if isAdminPlan() || isManager();
    }
    match /smartObjectives/{docId} {
      allow read: if isAdminPlan() || isCaptacion() || isManager();
      allow create, update: if isAdminPlan() || isManager() || isCaptacion();
      allow delete: if isAdminPlan() || isManager();
    }
    match /temporaryAccess/{docId} {
      allow read: if isSignedIn();
      allow write: if isAdminPlan();
    }
    match /orgChartHistory/{docId} {
      allow read: if isAdminPlan() || isManager() || isAuditor();
      allow write: if isAdminPlan();
    }
    match /dcHistory/{docId} {
      allow read: if isAdminPlan() || isManager() || isAuditor();
      allow write: if isAdminPlan();
    }
    match /auditLogs/{docId} {
      allow read: if isAdminPlan() || isAuditor();
      allow create: if isSignedIn();
      allow update, delete: if false;
    }
  }
}
```
