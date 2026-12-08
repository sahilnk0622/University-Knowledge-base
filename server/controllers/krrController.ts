import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { krrService } from '../services/krrService.ts';
import {
  sanitizeEntitiesInput,
  sanitizeFactsInput,
  sanitizeRulesInput,
} from '../validators/krrValidators.ts';

export function handleForwardChaining(req: AuthenticatedRequest, res: Response): void {
  const facts = sanitizeFactsInput(req.body?.facts);
  const rules = sanitizeRulesInput(req.body?.rules);
  if (!facts || !rules) {
    res.status(400).json({ error: 'Invalid facts or rules payload.' });
    return;
  }
  const result = krrService.executeForwardChaining(facts, rules);
  res.json(result);
}

export function handleBackwardChaining(req: AuthenticatedRequest, res: Response): void {
  const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim().slice(0, 200) : '';
  const facts = sanitizeFactsInput(req.body?.facts);
  const rules = sanitizeRulesInput(req.body?.rules);
  if (!goal || !facts || !rules) {
    res.status(400).json({ error: 'Invalid goal, facts, or rules payload.' });
    return;
  }
  const result = krrService.executeBackwardChaining(goal, facts, rules);
  res.json(result);
}

export function handleNaturalQuery(req: AuthenticatedRequest, res: Response): void {
  const question =
    typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 300) : '';
  const entities = sanitizeEntitiesInput(req.body?.entities);
  const facts = sanitizeFactsInput(req.body?.facts);
  const rules = sanitizeRulesInput(req.body?.rules);
  if (!question || !entities || !facts || !rules) {
    res.status(400).json({ error: 'Invalid query, entities, facts, or rules payload.' });
    return;
  }
  const result = krrService.executeNaturalQuery(question, entities, facts, rules);
  res.json(result);
}

export function handleTestRule(req: AuthenticatedRequest, res: Response): void {
  const rules = sanitizeRulesInput(req.body?.rule ? [req.body.rule] : null);
  const facts = sanitizeFactsInput(req.body?.facts);
  if (!rules || rules.length === 0 || !facts) {
    res.status(400).json({ error: 'Invalid rule or facts payload.' });
    return;
  }
  const outcome = krrService.testRuleAgainstFacts(rules[0], facts);
  if (!outcome.valid) {
    res.status(400).json({ error: outcome.error });
    return;
  }
  res.json(outcome.result);
}
