import type { EntityReference, KnowledgeFact, LogicalRule } from '../../src/knowledgeEngine/types.ts';

function isPlainString(val: unknown, maxLen: number): val is string {
  return typeof val === 'string' && val.length <= maxLen;
}

export function sanitizeFactsInput(raw: unknown): KnowledgeFact[] | null {
  if (!Array.isArray(raw) || raw.length > 500) return null;
  const out: KnowledgeFact[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const rec = item as Record<string, unknown>;
    if (
      !isPlainString(rec.id, 128) ||
      !isPlainString(rec.predicate, 64) ||
      !isPlainString(rec.subjectId, 64) ||
      !isPlainString(rec.subjectLabel, 120) ||
      !isPlainString(rec.objectId, 64) ||
      !isPlainString(rec.objectLabel, 120)
    ) {
      return null;
    }
    out.push({
      id: rec.id,
      predicate: rec.predicate,
      subjectId: rec.subjectId,
      subjectLabel: rec.subjectLabel,
      objectId: rec.objectId,
      objectLabel: rec.objectLabel,
      category: isPlainString(rec.category, 64) ? rec.category : 'General',
      sourceEntity: isPlainString(rec.sourceEntity, 64) ? rec.sourceEntity : rec.subjectId,
      createdAt: isPlainString(rec.createdAt, 64) ? rec.createdAt : new Date().toISOString(),
    });
  }
  return out;
}

export function sanitizeRulesInput(raw: unknown): LogicalRule[] | null {
  if (!Array.isArray(raw) || raw.length > 100) return null;
  const out: LogicalRule[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const rec = item as Record<string, unknown>;
    if (
      !isPlainString(rec.id, 128) ||
      !isPlainString(rec.ruleCode, 32) ||
      !isPlainString(rec.name, 120) ||
      !isPlainString(rec.description, 500) ||
      !Array.isArray(rec.conditions) ||
      rec.conditions.length === 0 ||
      rec.conditions.length > 6 ||
      !rec.conditions.every((c) => isPlainString(c, 160)) ||
      !isPlainString(rec.conclusion, 160) ||
      typeof rec.enabled !== 'boolean'
    ) {
      return null;
    }
    out.push({
      id: rec.id,
      ruleCode: rec.ruleCode,
      name: rec.name,
      description: rec.description,
      conditions: rec.conditions as string[],
      conclusion: rec.conclusion,
      enabled: rec.enabled,
      isSystemDefault: Boolean(rec.isSystemDefault),
    });
  }
  return out;
}

export function sanitizeEntitiesInput(raw: unknown): EntityReference[] | null {
  if (!Array.isArray(raw) || raw.length > 500) return null;
  const validTypes = new Set(['student', 'faculty', 'department', 'course']);
  const out: EntityReference[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const rec = item as Record<string, unknown>;
    if (
      !isPlainString(rec.id, 64) ||
      !isPlainString(rec.label, 120) ||
      typeof rec.type !== 'string' ||
      !validTypes.has(rec.type)
    ) {
      return null;
    }
    out.push({
      id: rec.id,
      label: rec.label,
      type: rec.type as EntityReference['type'],
    });
  }
  return out;
}
