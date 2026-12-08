import type { KnowledgeFact } from '../types.ts';
import { formatPredicateNotation, normalizeIdentifier } from '../rules/ruleParser.ts';

export function factSignature(predicate: string, subjectId: string, objectId: string): string {
  return `${predicate.trim().toLowerCase()}(${normalizeIdentifier(subjectId)},${normalizeIdentifier(objectId)})`;
}

export function buildLabelLookup(facts: KnowledgeFact[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const fact of facts) {
    if (fact.subjectId && fact.subjectLabel) {
      map.set(normalizeIdentifier(fact.subjectId), fact.subjectLabel);
    }
    if (fact.objectId && fact.objectLabel) {
      map.set(normalizeIdentifier(fact.objectId), fact.objectLabel);
    }
  }
  return map;
}

export function factToReadableString(fact: KnowledgeFact): string {
  return formatPredicateNotation(fact.predicate, fact.subjectLabel || fact.subjectId, fact.objectLabel || fact.objectId);
}

export function deduplicateFacts(facts: KnowledgeFact[]): KnowledgeFact[] {
  const seen = new Set<string>();
  const result: KnowledgeFact[] = [];
  for (const fact of facts) {
    const sig = factSignature(fact.predicate, fact.subjectId, fact.objectId);
    if (!seen.has(sig)) {
      seen.add(sig);
      result.push(fact);
    }
  }
  return result;
}
