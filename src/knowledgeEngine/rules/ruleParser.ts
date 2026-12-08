import type { LogicalAtom } from '../types.ts';

const ATOM_REGEX = /^([a-zA-Z_][a-zA-Z0-9_]*)\(\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)$/;

export function isVariable(term: string): boolean {
  return term.startsWith('?') && term.length > 1;
}

export function normalizeIdentifier(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function parseAtom(expression: string): LogicalAtom | null {
  const trimmed = expression.trim();
  const match = ATOM_REGEX.exec(trimmed);
  if (!match) {
    return null;
  }
  const predicate = match[1].trim();
  const rawSubject = match[2].trim();
  const rawObject = match[3].trim();

  return {
    predicate,
    subject: isVariable(rawSubject) ? rawSubject : normalizeIdentifier(rawSubject),
    object: isVariable(rawObject) ? rawObject : normalizeIdentifier(rawObject),
  };
}

export function formatPredicateNotation(predicate: string, subject: string, object: string): string {
  const formatTerm = (term: string) => term.trim().replace(/\s+/g, '_').replace(/\./g, '');
  return `${predicate}(${formatTerm(subject)}, ${formatTerm(object)})`;
}

export function substituteAtom(atom: LogicalAtom, bindings: Record<string, string>): LogicalAtom {
  return {
    predicate: atom.predicate,
    subject: isVariable(atom.subject) && bindings[atom.subject] !== undefined
      ? bindings[atom.subject]
      : atom.subject,
    object: isVariable(atom.object) && bindings[atom.object] !== undefined
      ? bindings[atom.object]
      : atom.object,
  };
}

export function validateRuleSyntax(conditions: string[], conclusion: string): { valid: boolean; error?: string } {
  if (!Array.isArray(conditions) || conditions.length === 0) {
    return { valid: false, error: 'At least one condition predicate is required.' };
  }
  for (const cond of conditions) {
    if (!parseAtom(cond)) {
      return {
        valid: false,
        error: `Invalid condition syntax "${cond}". Expected format: predicate(?varA, ?varB) or predicate(Entity, ?var).`,
      };
    }
  }
  if (!parseAtom(conclusion)) {
    return {
      valid: false,
      error: `Invalid conclusion syntax "${conclusion}". Expected format: predicate(?varA, ?varB).`,
    };
  }
  return { valid: true };
}
