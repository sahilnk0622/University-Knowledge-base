import type {
  ForwardChainingResult,
  ForwardIterationStep,
  KnowledgeFact,
  LogicalAtom,
  LogicalRule,
} from '../types.ts';
import { buildLabelLookup, factSignature, factToReadableString } from '../facts/factStore.ts';
import { isVariable, normalizeIdentifier, parseAtom, substituteAtom } from '../rules/ruleParser.ts';

interface BindingMatch {
  bindings: Record<string, string>;
  matchedFacts: KnowledgeFact[];
}

function unifyAtomWithFact(
  atom: LogicalAtom,
  fact: KnowledgeFact,
  currentBindings: Record<string, string>
): Record<string, string> | null {
  if (atom.predicate.toLowerCase() !== fact.predicate.toLowerCase()) {
    return null;
  }

  const nextBindings: Record<string, string> = { ...currentBindings };
  const factSubject = normalizeIdentifier(fact.subjectId);
  const factObject = normalizeIdentifier(fact.objectId);

  if (isVariable(atom.subject)) {
    const existing = nextBindings[atom.subject];
    if (existing !== undefined && existing !== factSubject) {
      return null;
    }
    nextBindings[atom.subject] = factSubject;
  } else if (normalizeIdentifier(atom.subject) !== factSubject) {
    return null;
  }

  if (isVariable(atom.object)) {
    const existing = nextBindings[atom.object];
    if (existing !== undefined && existing !== factObject) {
      return null;
    }
    nextBindings[atom.object] = factObject;
  } else if (normalizeIdentifier(atom.object) !== factObject) {
    return null;
  }

  return nextBindings;
}

function matchConditions(
  conditionAtoms: LogicalAtom[],
  index: number,
  workingMemory: KnowledgeFact[],
  currentBindings: Record<string, string>,
  matchedFacts: KnowledgeFact[]
): BindingMatch[] {
  if (index >= conditionAtoms.length) {
    return [{ bindings: currentBindings, matchedFacts }];
  }

  const currentAtom = substituteAtom(conditionAtoms[index], currentBindings);
  const results: BindingMatch[] = [];

  for (const fact of workingMemory) {
    const updatedBindings = unifyAtomWithFact(currentAtom, fact, currentBindings);
    if (updatedBindings) {
      const subMatches = matchConditions(
        conditionAtoms,
        index + 1,
        workingMemory,
        updatedBindings,
        [...matchedFacts, fact]
      );
      results.push(...subMatches);
    }
  }

  return results;
}

export function runForwardChaining(
  storedFacts: KnowledgeFact[],
  rules: LogicalRule[],
  maxIterations = 25
): ForwardChainingResult {
  const workingMemory: KnowledgeFact[] = storedFacts.map((fact) => ({
    ...fact,
    isInferred: false,
  }));
  const seenSignatures = new Set<string>(
    workingMemory.map((f) => factSignature(f.predicate, f.subjectId, f.objectId))
  );
  const labelLookup = buildLabelLookup(workingMemory);

  const activeRules = rules.filter((r) => r.enabled);
  const inferredFacts: KnowledgeFact[] = [];
  const steps: ForwardIterationStep[] = [];

  let iteration = 0;
  let derivedCounter = 0;

  while (iteration < maxIterations) {
    iteration += 1;
    let addedInIteration = 0;

    for (const rule of activeRules) {
      const parsedConditions = rule.conditions.map(parseAtom);
      const parsedConclusion = parseAtom(rule.conclusion);
      if (parsedConditions.some((c) => c === null) || !parsedConclusion) {
        continue;
      }

      const validConditions = parsedConditions as LogicalAtom[];
      const matches = matchConditions(validConditions, 0, workingMemory, {}, []);

      for (const match of matches) {
        const concreteConclusion = substituteAtom(parsedConclusion, match.bindings);
        if (isVariable(concreteConclusion.subject) || isVariable(concreteConclusion.object)) {
          continue;
        }

        const sig = factSignature(
          concreteConclusion.predicate,
          concreteConclusion.subject,
          concreteConclusion.object
        );
        if (seenSignatures.has(sig)) {
          continue;
        }

        seenSignatures.add(sig);
        derivedCounter += 1;
        addedInIteration += 1;

        const subjectLabel =
          labelLookup.get(concreteConclusion.subject) || concreteConclusion.subject;
        const objectLabel =
          labelLookup.get(concreteConclusion.object) || concreteConclusion.object;

        const derivedFact: KnowledgeFact = {
          id: `inferred_${rule.ruleCode.toLowerCase()}_${derivedCounter}_${concreteConclusion.subject}_${concreteConclusion.object}`,
          predicate: concreteConclusion.predicate,
          subjectId: concreteConclusion.subject,
          subjectLabel,
          objectId: concreteConclusion.object,
          objectLabel,
          category: 'Inferred',
          sourceEntity: rule.ruleCode,
          createdAt: new Date().toISOString(),
          isInferred: true,
          derivedByRuleId: rule.id,
          derivedByRuleCode: rule.ruleCode,
          derivedByRuleName: rule.name,
          supportingFactIds: match.matchedFacts.map((f) => f.id),
          iteration,
        };

        workingMemory.push(derivedFact);
        inferredFacts.push(derivedFact);

        const premisesText = match.matchedFacts.map(factToReadableString).join(' AND ');
        steps.push({
          iteration,
          ruleId: rule.id,
          ruleCode: rule.ruleCode,
          ruleName: rule.name,
          derivedFact,
          matchedFacts: match.matchedFacts,
          explanation: `Applied ${rule.ruleCode} (${rule.name}) from ${premisesText} -> ${factToReadableString(derivedFact)}`,
        });
      }
    }

    if (addedInIteration === 0) {
      break;
    }
  }

  return {
    storedFactsCount: storedFacts.length,
    inferredFacts,
    allFacts: workingMemory,
    iterations: iteration,
    steps,
    rulesEvaluated: activeRules.length,
  };
}
