# Security Specification & Payload-First TDD (`Gestión Humana SGI — Laboratorios La Santé`)

## 1. Data Invariants

1. **Identity & Privilege Isolation**: Every user profile in `/users/{uid}` is strictly bound to `uid == request.auth.uid` (unless created/managed by a verified `admin_planificacion` / bootstrapped admin). Self-registered users can NEVER self-assign `admin_planificacion`, `admin_captacion`, `gerente_area`, or `auditor_sgc`; only `colaborador` is permitted on self-create, and RBAC fields (`role`, `gerenciaId`, `employeeId`, `positionId`) are immutable for non-admins.
2. **PII Isolation**: `/users/{uid}` and `/employees/{employeeId}` contain PII (`email`, `ci`). Blanket `isSignedIn()` reads are strictly forbidden; reads require owner match, area manager match (`gerenciaId`), or verified `admin_planificacion`.
3. **Verified Identity Mandate**: All writes and sensitive reads require `request.auth != null && request.auth.token.email_verified == true`.
4. **Relational Integrity**: Positions (`gerenciaId`), Employees (`gerenciaId`, `positionId`), Job Descriptions (`gerenciaId`, `positionId`), Temporary Access (`dcId`), and History entries (`gerenciaId`, `dcId`) must reference existing parent documents on `create` (`exists(...)`).
5. **Temporal & Immutable Integrity**: All documents stamp `createdAt == request.time` on `create` and `updatedAt == request.time` on `create`/`update`; `createdAt` and document `id` are immortal and cannot be mutated on `update`. Historical repositories (`/orgChartHistory`, `/dcHistory`, `/auditLogs`) are strictly append-only (`update: false, delete: false`).
6. **Terminal State Locking**: Once a Job Description reaches `status == 'Obsoleta'`, non-admin updates are strictly blocked.
7. **Action-Based Updates & Strict Keys**: Every `create` enforces `keys().hasAll(...) && keys().hasOnly(...)`. Every `update` invokes `isValid[Entity](incoming())` FIRST and restricts mutable fields with `incoming().diff(existing()).affectedKeys().hasOnly(...)`.
8. **Path & Size Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) enforces `isValidId(...)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and every string and list enforces explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return `PERMISSION_DENIED`)

1. **Self-Assigned Admin Escalation (`CREATE /users/{uid}`)**:
   `{ "uid": "attacker1", "email": "attacker@example.com", "displayName": "Attacker", "title": "Hack", "role": "admin_planificacion", "emailVerified": true, "createdAt": "<serverTime>", "updatedAt": "<serverTime>" }`
2. **Role Mutation on Own Profile (`UPDATE /users/{uid}`)**:
   `{ "role": "admin_planificacion", "updatedAt": "<serverTime>" }`
3. **Email Spoofing Without Verification (`GET /users/other` or `CREATE /gerencias/ger-x`)**:
   Token `{ "email": "victoria152118@gmail.com", "email_verified": false }`
4. **PII Blanket Read (`GET /employees/emp-f001` by `admin_captacion` or another `colaborador`)**:
   Authenticated non-owner attempting to read another employee's `ci` and `email`.
5. **Shadow / Ghost Field Injection (`CREATE /positions/pos-shadow`)**:
   Valid position payload plus ghost field `"isSuperApproved": true` (blocked by `keys().hasOnly`).
6. **Path ID Poisoning (`CREATE /gerencias/../../../etc$passwd!` or 200-char ID)**:
   Invalid document ID characters / length > 128 (blocked by `isValidId`).
7. **Resource Exhaustion / 1MB String Value Poisoning (`UPDATE /jobDescriptions/dc-1`)**:
   Whitelisted field `purpose` filled with > 4000 characters (blocked by `isValidJobDescription` size guard).
8. **Unbounded Array Injection (`UPDATE /jobDescriptions/dc-1`)**:
   `finalidades` list with > 40 items or invalid element types (blocked by list size & type guard).
9. **Client Timestamp Forgery (`CREATE /auditLogs/aud-fake`)**:
   `createdAt` set to `"2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Immortal History Tampering (`UPDATE` or `DELETE /auditLogs/aud-1`, `/orgChartHistory/h-1`, `/dcHistory/h-1`)**:
    Even an `admin_planificacion` attempting to mutate or delete an immutable audit/history record.
11. **Terminal State Bypass (`UPDATE /jobDescriptions/dc-obsoleta`)**:
    Gerente or Colaborador attempting to update a Job Description whose existing `status == 'Obsoleta'`.
12. **Orphaned Record Creation (`CREATE /positions/pos-orphan`)**:
    Position referencing a non-existent `gerenciaId: "ger-does-not-exist"` (blocked by `exists(...)`).
