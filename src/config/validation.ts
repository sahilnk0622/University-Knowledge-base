// Synchronized with firebase-blueprint.json schema limits and regex patterns

export const VALIDATION_LIMITS = {
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  idMaxLength: 64,
  uidMaxLength: 128,
  nameMaxLength: 120,
  emailMaxLength: 160,
  encryptedEmailMaxLength: 512,
  courseCodeMaxLength: 32,
  specializationMaxLength: 200,
  descriptionMaxLength: 600,
  ruleDescriptionMaxLength: 500,
  ruleExpressionMaxLength: 160,
  ruleConditionsMaxCount: 6,
  questionMaxLength: 300,
  answerMaxLength: 1000,
} as const;

export function isValidSlugId(value: string, maxLength: number = VALIDATION_LIMITS.idMaxLength): boolean {
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= maxLength &&
    VALIDATION_LIMITS.idPattern.test(value)
  );
}

export function isValidEmail(email: string): boolean {
  return (
    typeof email === 'string' &&
    email.length >= 3 &&
    email.length <= VALIDATION_LIMITS.emailMaxLength &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function maskEmail(email: string): string {
  const parts = email.trim().split('@');
  if (parts.length !== 2) return '***@universe.edu';
  const [local, domain] = parts;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}
