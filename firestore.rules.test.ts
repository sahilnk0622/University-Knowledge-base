import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isValidEmail, isValidSlugId, VALIDATION_LIMITS } from './src/config/validation';

test('firestore.rules includes default deny, RBAC, PII isolation, and no blanket list reads', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rules.includes('allow read, write: if false;'), 'Global safety net required');
  assert.ok(rules.includes('email_verified == true'), 'Verified email check required');
  assert.ok(rules.includes('match /private/{docId}'), 'PII subcollection isolation required');
  assert.ok(!rules.includes('allow list: if isSignedIn();'), 'Blanket list reads forbidden');
  assert.ok(!rules.includes('allow read: if isSignedIn();'), 'Blanket reads forbidden');
});

test('Dirty Dozen payload validation rejects oversized strings, invalid IDs, and malformed emails', () => {
  assert.equal(isValidSlugId('../../admin'), false);
  assert.equal(isValidSlugId('a'.repeat(VALIDATION_LIMITS.idMaxLength + 1)), false);
  assert.equal(isValidSlugId('aiml_dept_01'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidEmail('aarav@universe.edu'), true);
});
