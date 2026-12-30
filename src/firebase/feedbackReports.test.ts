import assert from 'node:assert/strict';
import test from 'node:test';
import type { User } from 'firebase/auth';
import {
  FEEDBACK_ADMIN_EMAIL,
  FEEDBACK_MESSAGE_MAX,
  buildFeedbackCreatePayload,
  formatFeedbackAiSummary,
  isFeedbackAdminUser,
  stripUnsafeText,
  type FeedbackReportRecord,
  type FeedbackReportType,
} from './feedbackReports';

const EXPECTED_CREATE_KEYS = [
  'type',
  'message',
  'contact',
  'status',
  'userUid',
  'userEmail',
  'userName',
  'isGuest',
  'labId',
  'labTitle',
  'stageIndex',
  'labMode',
  'lang',
  'viewport',
  'orientation',
  'userAgent',
  'urlPath',
].sort();

test('isFeedbackAdminUser grants access only to verified admin email', () => {
  assert.equal(isFeedbackAdminUser(null), false);
  assert.equal(
    isFeedbackAdminUser({
      uid: 'u1',
      email: FEEDBACK_ADMIN_EMAIL,
      emailVerified: false,
    }),
    false
  );
  assert.equal(
    isFeedbackAdminUser({
      uid: 'u2',
      email: 'student@example.com',
      emailVerified: true,
    }),
    false
  );
  assert.equal(
    isFeedbackAdminUser({
      uid: 'admin-1',
      email: FEEDBACK_ADMIN_EMAIL.toUpperCase(),
      emailVerified: true,
    }),
    true
  );
});

test('stripUnsafeText removes control chars and angle brackets and enforces bounds', () => {
  const cleaned = stripUnsafeText('  <script>alert(1)</script>\u0007 hello  ', 40);
  assert.equal(cleaned, 'scriptalert(1)/script hello');
  assert.ok(cleaned.length <= 40);
});

test('buildFeedbackCreatePayload builds exact schema for guest and signed-in users', () => {
  const guestResult = buildFeedbackCreatePayload({
    type: 'design',
    message: 'الزر يغطي المجهر في الوضع الأفقي',
    contact: '@tester',
    context: {
      labId: 'plasmid-genetic-circuits',
      labTitle: 'الدارات الجينية',
      stageIndex: 'Scene 2',
      labMode: 'training',
      lang: 'ar',
    },
    user: null,
  });

  assert.equal(guestResult.ok, true);
  if (!guestResult.ok) return;
  assert.deepEqual(Object.keys(guestResult.data).sort(), EXPECTED_CREATE_KEYS);
  assert.equal(guestResult.data.isGuest, true);
  assert.equal(guestResult.data.userUid, null);
  assert.equal(guestResult.data.userEmail, null);
  assert.equal(guestResult.data.userName, null);
  assert.equal(guestResult.data.status, 'new');
  assert.equal(guestResult.data.contact, '@tester');

  const fakeUser = {
    uid: 'firebase_uid_123',
    email: 'learner@labcraft.app',
    displayName: 'Sara',
  } as unknown as User;

  const authResult = buildFeedbackCreatePayload({
    type: 'scientific',
    message: 'Check the promoter equation in step 2 please.',
    context: {
      labId: 'pcr-gel',
      labTitle: 'PCR',
      labMode: 'exam',
      lang: 'en',
    },
    user: fakeUser,
  });

  assert.equal(authResult.ok, true);
  if (!authResult.ok) return;
  assert.deepEqual(Object.keys(authResult.data).sort(), EXPECTED_CREATE_KEYS);
  assert.equal(authResult.data.isGuest, false);
  assert.equal(authResult.data.userUid, 'firebase_uid_123');
  assert.equal(authResult.data.userEmail, 'learner@labcraft.app');
  assert.equal(authResult.data.userName, 'Sara');
  assert.equal(authResult.data.contact, null);
});

test('buildFeedbackCreatePayload validates message bounds and report type', () => {
  const tooShort = buildFeedbackCreatePayload({
    type: 'technical',
    message: 'hi',
    context: { lang: 'en' },
    user: null,
  });
  assert.deepEqual(tooShort, { ok: false, reason: 'invalid_message' });

  const invalidType = buildFeedbackCreatePayload({
    type: 'other' as FeedbackReportType,
    message: 'This is a valid length message',
    context: { lang: 'en' },
    user: null,
  });
  assert.deepEqual(invalidType, { ok: false, reason: 'invalid_type' });

  const overMax = buildFeedbackCreatePayload({
    type: 'suggestion',
    message: 'x'.repeat(FEEDBACK_MESSAGE_MAX + 250),
    context: { lang: 'en' },
    user: null,
  });
  assert.equal(overMax.ok, true);
  if (overMax.ok) {
    assert.equal(
      (overMax.data.message as string).length,
      FEEDBACK_MESSAGE_MAX
    );
  }
});

test('formatFeedbackAiSummary includes key debugging metadata', () => {
  const sample: FeedbackReportRecord = {
    id: 'fb_123_abc',
    type: 'design',
    message: 'Overlap on landscape 844x390',
    contact: 'demo@example.com',
    status: 'new',
    userUid: null,
    userEmail: null,
    userName: null,
    isGuest: true,
    labId: 'hplc',
    labTitle: 'HPLC Lab',
    stageIndex: 'Step 2',
    labMode: 'training',
    lang: 'ar',
    viewport: '844×390',
    orientation: 'landscape',
    userAgent: 'TestAgent/1.0',
    urlPath: '/',
    createdAtMs: Date.UTC(2026, 11, 30, 10, 0, 0),
  };

  const summary = formatFeedbackAiSummary(sample);
  assert.match(summary, /fb_123_abc/);
  assert.match(summary, /HPLC Lab/);
  assert.match(summary, /844×390 • landscape/);
  assert.match(summary, /Guest \(demo@example\.com\)/);
  assert.match(summary, /Overlap on landscape 844x390/);
});
