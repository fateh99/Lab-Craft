import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildLabRunFields,
  buildUserProfileFields,
  mergePlayerProgress,
  validateLabRunDocument,
  validateUserProfileDocument,
} from './src/firebase/payloadGuards';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

const rulesText = fs.readFileSync(RULES_PATH, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8')) as {
  entities: Record<string, unknown>;
  firestore: Record<string, unknown>;
};

test('firestore.rules uses rules_version 2 and starts with global default-deny', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2';/);
  assert.match(
    rulesText,
    /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/
  );
});

test('every collection in firebase-blueprint.json has an explicit match block in firestore.rules', () => {
  assert.ok(blueprint.firestore['/users/{userId}']);
  assert.ok(blueprint.firestore['/users/{userId}/labRuns/{runId}']);
  assert.ok(blueprint.firestore['/admins/{userId}']);

  assert.match(rulesText, /match \/users\/\{userId\}/);
  assert.match(rulesText, /match \/labRuns\/\{runId\}/);
  assert.match(rulesText, /match \/admins\/\{userId\}/);
});

test('Dirty Dozen #1–#12: security guards and payload validation reject all adversarial cases', () => {
  const validProfile = {
    ownerId: 'uid_A',
    displayName: 'Dr. Sara',
    preferredLang: 'ar',
    ppeDone: true,
    totalXp: 420,
    completedMissionIds: ['micro-isolation-identification'],
    bestScores: { 'micro-isolation-identification': 94 },
    createdAt: { _serverTimestamp: true },
    updatedAt: { _serverTimestamp: true },
  };
  assert.equal(validateUserProfileDocument(validProfile, 'uid_A'), true);

  // 1. Identity Spoofing
  assert.equal(
    validateUserProfileDocument({ ...validProfile, ownerId: 'uid_B' }, 'uid_A'),
    false
  );
  assert.match(rulesText, /incoming\(\)\.ownerId == request\.auth\.uid/);

  // 2. Cross-User Read (PII Blanket Test)
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*allow get: if isSignedIn\(\) && isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*allow list: if false;/);

  // 3. Shadow Field Injection (isAdmin / role)
  assert.equal(
    validateUserProfileDocument({ ...validProfile, isAdmin: true }, 'uid_A'),
    false
  );
  assert.equal(
    validateUserProfileDocument({ ...validProfile, role: 'admin' }, 'uid_A'),
    false
  );
  assert.match(rulesText, /data\.keys\(\)\.hasOnly\(/);

  // 4. Unverified Email Spoofing
  assert.match(rulesText, /function isVerifiedUser\(\)\s*\{\s*return isSignedIn\(\) && request\.auth\.token\.email_verified == true;/);
  assert.match(rulesText, /function isAdmin\(\)\s*\{\s*return isVerifiedUser\(\)/);

  // 5. Path Variable Poisoning
  assert.equal(
    validateLabRunDocument(
      {
        runId: '../evil?'.repeat(30),
        ownerId: 'uid_A',
        missionId: 'micro-gram-stain',
        score: 88,
        passed: true,
        xpEarned: 360,
        createdAt: { _serverTimestamp: true },
      },
      'uid_A',
      '../evil?'.repeat(30)
    ),
    false
  );
  assert.match(rulesText, /function isValidId\(id\)[\s\S]*id\.size\(\) <= 128 && id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);

  // 6. Client Timestamp Forgery
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);

  // 7. Immortal Field Tampering
  assert.match(rulesText, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rulesText, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);

  // 8. Value Poisoning on Allowed Update Key
  assert.equal(
    validateUserProfileDocument({ ...validProfile, totalXp: 999999999 }, 'uid_A'),
    false
  );
  assert.equal(
    validateUserProfileDocument({ ...validProfile, displayName: 'x'.repeat(500) }, 'uid_A'),
    false
  );
  assert.match(rulesText, /allow update: if isVerifiedUser\(\)\s*&& isValidId\(userId\)\s*&& isValidUserProfile\(incoming\(\), userId\)/);

  // 9. Array Exhaustion
  assert.equal(
    validateUserProfileDocument(
      {
        ...validProfile,
        completedMissionIds: Array.from({ length: 51 }, (_, i) => `m_${i}`),
      },
      'uid_A'
    ),
    false
  );
  assert.equal(
    validateUserProfileDocument(
      { ...validProfile, completedMissionIds: [123 as unknown as string] },
      'uid_A'
    ),
    false
  );

  // 10. Orphaned Subcollection Write (Master Gate)
  assert.match(
    rulesText,
    /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)[\s\S]*get\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)\.data\.ownerId == request\.auth\.uid/
  );

  // 11. Audit Log Tampering (Immutable labRuns)
  assert.match(rulesText, /match \/labRuns\/\{runId\}[\s\S]*allow update: if false;/);

  // 12. Admin Registry Self-Grant
  assert.match(rulesText, /match \/admins\/\{userId\}[\s\S]*allow create, update, delete: if false;/);
});

test('Query Trust Test: allow list on labRuns enforces resource.data.ownerId without get()/exists()', () => {
  const listMatch = rulesText.match(/match \/labRuns\/\{runId\}[\s\S]*?(allow list:[^;]+;)/);
  assert.ok(listMatch, 'labRuns allow list block must exist');
  assert.match(listMatch[1], /resource\.data\.ownerId == request\.auth\.uid/);
  assert.doesNotMatch(listMatch[1], /\bget\(|\bexists\(/);
});

test('mergePlayerProgress merges local and cloud progress monotonically within schema bounds', () => {
  const merged = mergePlayerProgress(
    {
      completedMissionIds: ['micro-gram-stain'],
      bestScores: { 'micro-gram-stain': 82, 'acid-base-titration': 70 },
      totalXp: 360,
    },
    {
      completedMissionIds: ['chem-hplc-paracetamol-assay'],
      bestScores: { 'micro-gram-stain': 95, 'chem-hplc-paracetamol-assay': 91 },
      totalXp: 720,
    }
  );
  assert.deepEqual(merged.completedMissionIds, [
    'micro-gram-stain',
    'chem-hplc-paracetamol-assay',
  ]);
  assert.deepEqual(merged.bestScores, {
    'micro-gram-stain': 95,
    'acid-base-titration': 70,
    'chem-hplc-paracetamol-assay': 91,
  });
  assert.equal(merged.totalXp, 720);
});

test('buildUserProfileFields & buildLabRunFields defensively sanitize oversized/unsafe inputs', () => {
  const profile = buildUserProfileFields({
    ownerId: 'user_123',
    displayName: '   ' + 'A'.repeat(150),
    preferredLang: 'ar',
    ppeDone: true,
    progress: {
      completedMissionIds: ['valid-id', '../bad', 'valid-id'],
      bestScores: { 'valid-id': 140, __proto__: 99 } as Record<string, number>,
      totalXp: 250000,
    },
  });
  assert.ok(profile);
  assert.equal(profile.displayName.length, 80);
  assert.deepEqual(profile.completedMissionIds, ['valid-id']);
  assert.equal(profile.bestScores['valid-id'], 100);
  assert.equal(profile.totalXp, 100000);

  const run = buildLabRunFields({
    runId: 'run_1',
    ownerId: 'user_123',
    missionId: 'bio-mitosis-microscopy',
    score: 120,
    passed: true,
    xpEarned: 9999,
    specimenId: 'onion-root',
  });
  assert.ok(run);
  assert.equal(run.score, 100);
  assert.equal(run.xpEarned, 5000);
});
