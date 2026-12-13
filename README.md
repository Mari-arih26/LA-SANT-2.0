# Gestión Humana SGI — Laboratorios La Santé

Plataforma corporativa web para centralizar, crear, modificar, validar, firmar digitalmente y auditar **Organigramas** y **Descripciones de Cargo (DC)** del equipo de Gestión Humana de **Laboratorios La Santé** (Caracas, Venezuela y sedes internacionales).

## Stack Técnico
- **Frontend:** TypeScript + React 19 + Vite 8 + Tailwind CSS v4 (Sistema de diseño Enterprise Pharma & HR, grilla 8pt, contraste WCAG AA ≥ 4.5:1)
- **Backend / Nube:** SDK oficial de Firebase en TypeScript (`firebase/auth`, `firebase/firestore`, `firebase/storage`) con control RBAC de 5 roles, recuperación de clave por correo y Modo Demostración Local Persistente automático cuando `.env` no está configurado
- **Exportación Oficial:**
  - Descripciones de Cargo (`E – G – GH – 015#1 v.1` / `P-G-GH-015 v.4`): Word (`.docx`) y PDF oficial (`.pdf`) con logo corporativo
  - Organigramas (`P-G-GH-013 v.3` / `E-O-GH-v.1`): SIEMPRE como **esquema / diagrama visual** (Vector `.svg`, imagen alta resolución `.png` y `.pdf` horizontal con líneas continuas/punteadas y cajetín de aprobación), nunca en formato tabla
- **Asistencia IA:** Redacción de DC en 2 modos explícitos (estructurado anti-solape e independiente) y carga/conciliación masiva de bases de datos `.ods` / `.xlsx` / `.csv` (`Libro6`)

## Configuración de Firebase
1. Copie `.env.example` a `.env` y complete sus claves de Firebase Console.
2. Despliegue las reglas de seguridad RBAC incluidas:
   - `firestore.rules`
   - `storage.rules`

## Cuentas de Demostración Local (Clave: `LaSante2026!`)
| Rol / Portal | Correo |
|---|---|
| Administrador — Planificación, Compensación y Nómina | `planificacion.gh@lasante.com.ve` |
| Administrador — Captación | `captacion.gh@lasante.com.ve` |
| Gerente de Área (Gestión de Calidad y Asuntos Regulatorios) | `c.salazar@lasante.com.ve` |
| Colaborador (Acceso Temporal de Firma) | `j.hernandez@lasante.com.ve` |
| Auditor de Sistemas de Gestión (SGC / SGI) | `auditoria.sgc@lasante.com.ve` |

## Ejecución local
```bash
npm install
npm run typecheck
npm run dev
```
