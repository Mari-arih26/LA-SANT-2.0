import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  isValidFirestoreId,
  sanitizeFirestoreId,
  stripUndefinedDeep,
  convertTimestampsToIso,
  toFirestoreCreatePayload,
  toFirestoreUpdatePayload,
  buildUserProfileCreatePayload,
  hydrateDomainDoc,
  validateCreatePayloadAgainstBlueprint,
} from './src/utils/firestoreSerializer.ts';
import {
  getPermissions,
  isGrantActive,
  normalizeNivelLLS,
  ROLES,
} from './src/utils/rbac.ts';

const rulesText = readFileSync('./firestore.rules', 'utf8');
const blueprint = JSON.parse(readFileSync('./firebase-blueprint.json', 'utf8')) as {
  entities: Record<string, unknown>;
  firestore: Record<string, unknown>;
};

describe('Firestore Security Rules & Blueprint Invariants (Dirty Dozen)', () => {
  it('1. Enforces default-deny global catch-all at top of rules', () => {
    assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  });

  it('2. Covers every collection defined in firebase-blueprint.json', () => {
    const paths = Object.keys(blueprint.firestore);
    assert.ok(paths.length >= 9, 'Expected at least 9 collections in blueprint');
    for (const colPath of paths) {
      assert.ok(
        rulesText.includes(`match ${colPath}`),
        `Missing match block in firestore.rules for blueprint path ${colPath}`
      );
    }
  });

  it('3. Blocks Email Spoofing (mandates email_verified == true)', () => {
    assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
    assert.match(rulesText, /function isBootstrappedAdmin\(\) \{\s*return isVerifiedUser\(\)/);
  });

  it('4. Blocks Self-Assigned Admin Escalation & Role Mutation on /users/{uid}', () => {
    assert.match(rulesText, /incoming\(\)\.role == 'colaborador'/);
    assert.match(
      rulesText,
      /isOwner\(uid\)\s*&& incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['displayName', 'title', 'sede', 'updatedAt'\]\)/
    );
  });

  it('5. Blocks PII Blanket Reads (no allow read/list: if isSignedIn())', () => {
    assert.doesNotMatch(rulesText, /allow (read|get|list):\s*if\s+isSignedIn\(\)\s*;/);
    assert.doesNotMatch(rulesText, /allow (read|get|list):\s*if\s+isVerifiedUser\(\)\s*;/);
  });

  it('6. Rejects Shadow / Ghost Fields via blueprint validator and hasOnly gates', () => {
    const shadowPayload = {
      id: 'pos-shadow',
      code: 'DC-GG-SHAD',
      title: 'Shadow Position',
      gerenciaId: 'ger-gg',
      department: 'General',
      sede: 'PLANTA BOLEITA',
      level: 'Especialista',
      headcountBudget: 1,
      salaryOffer: { currency: 'USD', min: 1000, max: 1500, packageNotes: '' },
      isSuperApproved: true,
    };
    const res = validateCreatePayloadAgainstBlueprint('positions', 'pos-shadow', shadowPayload);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.includes('isSuperApproved')));
    assert.match(rulesText, /data\.keys\(\)\.hasOnly\(/);
  });

  it('7. Rejects Path ID Poisoning (special chars, slashes, >128 chars)', () => {
    assert.equal(isValidFirestoreId('../../../etc/passwd'), false);
    assert.equal(isValidFirestoreId('doc$with!bad@chars'), false);
    assert.equal(isValidFirestoreId('a'.repeat(129)), false);
    assert.equal(isValidFirestoreId('dc-ggcr-cc-esfq'), true);
    assert.equal(sanitizeFirestoreId('../bad/id!'), '---bad-id-');
  });

  it('8. Rejects Oversized Strings / Value Poisoning on JobDescriptions', () => {
    const oversized = {
      id: 'dc-1',
      status: 'Vigente',
      purpose: 'x'.repeat(4001),
    };
    const res = validateCreatePayloadAgainstBlueprint('jobDescriptions', 'dc-1', oversized);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.includes('4000')));
  });

  it('9. Enforces Temporal Integrity (request.time) and Immutable History/Audit collections', () => {
    assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
    assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
    const immutableMatches = rulesText.match(/allow update, delete: if false;/g) ?? [];
    assert.equal(immutableMatches.length, 3, 'Expected 3 immutable append-only collections');
  });

  it('10. Enforces Terminal State Locking on Obsoleta Job Descriptions', () => {
    assert.match(rulesText, /existing\(\)\.status != 'Obsoleta'/);
  });

  it('11. Enforces Relational Parent Existence Checks on Create', () => {
    assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/gerencias\/\$\(incoming\(\)\.gerenciaId\)\)/);
    assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/positions\/\$\(incoming\(\)\.positionId\)\)/);
    assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/jobDescriptions\/\$\(incoming\(\)\.dcId\)\)/);
  });

  it('12. Enforces Invalid Role & Status Rejection in Client Blueprint Preflight', () => {
    const badUser = validateCreatePayloadAgainstBlueprint('users', 'u1', {
      uid: 'u1',
      role: 'super_root_hacker',
    });
    assert.equal(badUser.valid, false);
    const badDc = validateCreatePayloadAgainstBlueprint('jobDescriptions', 'dc1', {
      id: 'dc1',
      status: 'InventedStatus',
    });
    assert.equal(badDc.valid, false);
  });
});

describe('Firestore Serializer & Domain Helpers', () => {
  const SENTINEL = { __sentinel: 'SERVER_TIMESTAMP' };

  it('strips undefined values deeply while preserving Date and custom objects', () => {
    const now = new Date('2026-12-13T10:00:00Z');
    const cleaned = stripUndefinedDeep({
      id: 'emp-1',
      optional: undefined,
      nested: { a: 1, b: undefined },
      ts: now,
    });
    assert.deepEqual(cleaned, { id: 'emp-1', nested: { a: 1 }, ts: now });
  });

  it('preserves string createdAt into originDate and stamps server timestamps on create', () => {
    const payload = toFirestoreCreatePayload(
      'jobDescriptions',
      {
        id: 'dc-1',
        title: 'Especialista',
        createdAt: '2026-11-01',
        shadowField: 'should-be-dropped',
      },
      SENTINEL
    );
    assert.equal(payload.originDate, '2026-11-01');
    assert.equal(payload.createdAt, SENTINEL);
    assert.equal(payload.updatedAt, SENTINEL);
    assert.equal('shadowField' in payload, false);
  });

  it('strips immutable fields on update and stamps updatedAt sentinel', () => {
    const patch = toFirestoreUpdatePayload(
      'positions',
      {
        id: 'pos-hack',
        createdAt: '2020-01-01',
        salaryOffer: { currency: 'USD', min: 1500, max: 2000, packageNotes: 'OK' },
        ghost: true,
      },
      SENTINEL
    );
    assert.equal('id' in patch, false);
    assert.equal('createdAt' in patch, false);
    assert.equal('ghost' in patch, false);
    assert.equal(patch.updatedAt, SENTINEL);
  });

  it('builds least-privilege user profile for non-admin and admin profile for bootstrapped admin', () => {
    const regular = buildUserProfileCreatePayload(
      { uid: 'u-regular', email: 'user@example.com', displayName: 'Ana', emailVerified: true },
      false,
      SENTINEL
    );
    assert.equal(regular.role, 'colaborador');
    assert.equal(regular.gerenciaId, null);

    const admin = buildUserProfileCreatePayload(
      { uid: 'u-admin', email: 'victoria152118@gmail.com', displayName: 'Victoria', emailVerified: true },
      true,
      SENTINEL
    );
    assert.equal(admin.role, 'admin_planificacion');
    assert.equal(admin.gerenciaId, 'ger-ggh');
  });

  it('converts Firestore-like Timestamp objects to ISO strings on hydrate', () => {
    const fakeTs = { toDate: () => new Date('2026-12-13T12:00:00.000Z') };
    const hydrated = hydrateDomainDoc<{ id: string; createdAt: string; updatedAt: string }>('dc-1', {
      originDate: '2026-11-01',
      createdAt: fakeTs,
      updatedAt: fakeTs,
    });
    assert.equal(hydrated.id, 'dc-1');
    assert.equal(hydrated.createdAt, '2026-11-01');
    assert.equal(hydrated.updatedAt, '2026-12-13T12:00:00.000Z');

    const rawConverted = convertTimestampsToIso({ ts: fakeTs });
    assert.equal(rawConverted.ts, '2026-12-13T12:00:00.000Z');
  });

  it('enforces RBAC permissions and grant expiration correctly', () => {
    assert.equal(getPermissions(ROLES.ADMIN_CAPTACION).canViewCI, false);
    assert.equal(getPermissions(ROLES.ADMIN_CAPTACION).canViewSalary, true);
    assert.equal(getPermissions(ROLES.AUDITOR_SGC).canDownloadFiles, false);
    assert.equal(normalizeNivelLLS('COMITE EJECUTIVO'), 'Comité ejecutivo');

    const futureGrant = {
      id: 'g1',
      type: 'colaborador_dc_sign' as const,
      targetEmail: 'a@b.com',
      targetName: 'A',
      targetRole: ROLES.COLABORADOR,
      dcId: 'dc-1',
      dcTitle: 'DC',
      gerenciaName: 'GG',
      grantedBy: 'Admin',
      grantedAt: new Date(Date.now() - 1000).toISOString(),
      expiresAt: new Date(Date.now() + 60000).toISOString(),
      active: true,
      reason: 'Sign',
      accessToken: 'TOK-1',
    };
    assert.equal(isGrantActive(futureGrant), true);
    assert.equal(isGrantActive({ ...futureGrant, active: false }), false);
    assert.equal(
      isGrantActive({ ...futureGrant, expiresAt: new Date(Date.now() - 5000).toISOString() }),
      false
    );
  });
});
