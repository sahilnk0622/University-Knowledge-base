import test from 'node:test';
import assert from 'node:assert/strict';
import { decryptSensitiveField, encryptSensitiveField } from './encryption';

test('AES-256-GCM encrypts and decrypts email PII accurately', () => {
  const email = 'aarav.sharma@universe.edu';
  const ciphertext = encryptSensitiveField(email);
  assert.ok(ciphertext.startsWith('v1:'));
  assert.notEqual(ciphertext, email);
  assert.equal(decryptSensitiveField(ciphertext), email);
});

test('AES-256-GCM uses unique random IV per encryption', () => {
  const email = 'priya@universe.edu';
  const c1 = encryptSensitiveField(email);
  const c2 = encryptSensitiveField(email);
  assert.notEqual(c1, c2);
  assert.equal(decryptSensitiveField(c1), email);
  assert.equal(decryptSensitiveField(c2), email);
});
