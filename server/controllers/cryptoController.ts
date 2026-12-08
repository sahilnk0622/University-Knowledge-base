import type { Response } from 'express';
import { decryptSensitiveField, encryptSensitiveField } from '../config/encryption.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';

export function handleEncryptFields(req: AuthenticatedRequest, res: Response): void {
  const values = req.body?.values;
  if (!Array.isArray(values) || values.length === 0 || values.length > 50) {
    res.status(400).json({ error: 'Expected an array of 1-50 string values.' });
    return;
  }
  const sanitized = values.map((v) => (typeof v === 'string' ? v.trim().slice(0, 200) : ''));
  if (sanitized.some((v) => !v)) {
    res.status(400).json({ error: 'All values must be non-empty strings.' });
    return;
  }
  const encrypted = sanitized.map((v) => encryptSensitiveField(v));
  res.json({ encrypted });
}

export function handleDecryptFields(req: AuthenticatedRequest, res: Response): void {
  const values = req.body?.values;
  if (!Array.isArray(values) || values.length === 0 || values.length > 100) {
    res.status(400).json({ error: 'Expected an array of 1-100 encrypted strings.' });
    return;
  }
  try {
    const decrypted = values.map((v) => {
      if (typeof v !== 'string' || v.length > 512) {
        throw new Error('Invalid ciphertext item.');
      }
      return decryptSensitiveField(v);
    });
    res.json({ decrypted });
  } catch {
    res.status(400).json({ error: 'Unable to decrypt one or more fields.' });
  }
}
