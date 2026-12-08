import { Router } from 'express';
import { handleDecryptFields, handleEncryptFields } from '../controllers/cryptoController.ts';
import {
  handleBackwardChaining,
  handleForwardChaining,
  handleNaturalQuery,
  handleTestRule,
} from '../controllers/krrController.ts';
import { optionalFirebaseAuth, requireFirebaseAuth } from '../middleware/authMiddleware.ts';

export function createApiRouter(): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'universe-krr-api' });
  });

  // Knowledge Representation & Reasoning REST endpoints
  router.post('/krr/forward', optionalFirebaseAuth, handleForwardChaining);
  router.post('/krr/backward', optionalFirebaseAuth, handleBackwardChaining);
  router.post('/krr/query', optionalFirebaseAuth, handleNaturalQuery);
  router.post('/krr/rules/test', optionalFirebaseAuth, handleTestRule);

  // Sensitive PII field encryption endpoints (strictly authenticated)
  router.post('/crypto/encrypt', requireFirebaseAuth, handleEncryptFields);
  router.post('/crypto/decrypt', requireFirebaseAuth, handleDecryptFields);

  return router;
}
