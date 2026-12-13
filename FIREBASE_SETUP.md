# Guía Técnica de Conexión a Firebase Productivo (Plan Spark) — LA-SANT-2.0

Esta guía técnica centraliza la configuración de **Firebase Authentication** y **Cloud Firestore** para conectar la plataforma de Gestión Humana SGI a su proyecto productivo de Firebase en el **plan gratuito Spark** (sin requerir Firebase Storage).

> **Nota de diseño:** Ninguna credencial, tarjeta técnica ni guía de configuración se expone en la interfaz operativa de los usuarios finales. Toda la integración corre de forma transparente desde `src/firebase/config.ts` y `src/services/dataStore.ts`.

---

## 1. Variables de entorno requeridas (`.env.local`)

Cree un archivo `.env.local` en la raíz del proyecto (excluido automáticamente por `.gitignore`) con las claves de su aplicación web en Firebase Console:

```env
VITE_FIREBASE_API_KEY="AIzaSy..."
VITE_FIREBASE_PROJECT_ID="mvp-la-sante"
VITE_FIREBASE_AUTH_DOMAIN="mvp-la-sante.firebaseapp.com"
VITE_FIREBASE_STORAGE_BUCKET="mvp-la-sante.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="18862570780"
VITE_FIREBASE_APP_ID="1:18862570780:web:cb1dde37da0a8267d44ed9"
```

Cuando `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` y `VITE_FIREBASE_AUTH_DOMAIN` están definidas, `isFirebaseConfigured` en `src/firebase/config.ts` activa automáticamente la conexión en vivo a Firebase y oculta los accesos demo en la pantalla de inicio de sesión.

---

## 2. Servicios de Firebase utilizados (100% compatibles con Plan Spark gratuito)

1. **Firebase Authentication**
   - Proveedor habilitado: **Correo electrónico y contraseña**.
   - Aprovisionamiento de nuevos usuarios desde **Usuarios y Accesos** mediante instancia secundaria (`getSecondaryAuth()`), sin cerrar la sesión del Administrador.
   - Recuperación de contraseña y verificación por correo electrónico (`sendPasswordResetEmail` / `sendEmailVerification`).
2. **Cloud Firestore**
   - Colecciones tipadas gestionadas por `src/services/dataStore.ts`:
     - `users`: perfiles RBAC por `uid` (`role`, `active`, `gerenciaId`, `displayName`, `title`, `sede`, `employeeId`, `positionId`).
     - `gerencias`: 8 gerencias oficiales, versiones `P-G-GH-013 v.3` y firmas digitales comprimidas en Base64.
     - `positions`: cargos, jerarquía `parentId`, nivel, banda SG y oferta salarial.
     - `employees`: colaboradores (esquema `Libro6.ods`) y estado de firma de DC.
     - `jobDescriptions`: Descripciones de Cargo oficiales (`E – G – GH – 015#1 v.1`), firmas digitales comprimidas en Base64 e historial de cambios de gerentes.
     - `smartObjectives`: Objetivos SMART formulados por gerentes, trazabilidad de autor/fecha y evaluaciones IA S-M-A-R-T.
     - `temporaryAccess`: permisos temporales con fecha de expiración y token para gerentes y colaboradores.
     - `orgChartHistory` y `dcHistory`: repositorios de versiones anteriores selladas como `OBSOLETO`.
     - `auditLogs`: bitácora inmutable de trazabilidad para auditoría SGC/SGI.
3. **Firmas digitales sin Firebase Storage**
   - Tanto las firmas trazadas en pantalla como las imágenes importadas (PNG con fondo transparente o JPG) se redimensionan y comprimen automáticamente en el navegador (`uploadSignatureImage` en `src/services/dataStore.ts`) a Base64 compacto (`<= 480×180 px`, ~10–45 KB) y se almacenan directamente en el documento correspondiente de Cloud Firestore.

---

## 3. Primer Administrador en Firestore (`users/{uid}`)

Después de crear tu primer usuario en **Firebase Console → Authentication → Users** y publicar `firestore.rules`:

1. Copia el **User UID** de tu cuenta administradora en **Authentication → Users**.
2. En **Firestore Database → Datos**, crea la colección `users` y un documento cuyo **ID de documento** sea exactamente ese `UID` con los campos:
   - `email` (string): tu correo corporativo
   - `displayName` (string): tu nombre completo
   - `title` (string): `"Administrador — Planificación, Compensación y Nómina"`
   - `role` (string): `"admin_planificacion"`
   - `active` (boolean): `true`
   - `gerenciaId` (null): `null`
   - `sede` (string): `"PLANTA BOLEITA — Caracas"`
3. Inicia sesión en la app y, en el módulo **Usuarios y Accesos**, haz clic en **Inicializar catálogo en la nube** para cargar las 8 gerencias, cargos, DC y objetivos SMART base en Firestore con un solo clic.
