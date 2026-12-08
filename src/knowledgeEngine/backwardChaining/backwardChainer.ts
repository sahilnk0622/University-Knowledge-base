import type {
  BackwardChainingResult,
  ExplanationStep,
  KnowledgeFact,
  LogicalAtom,
  LogicalRule,
  ProofNode,
} from '../types.ts';
import { buildLabelLookup, factSignature } from '../facts/factStore.ts';
import { formatPredicateNotation, isVariable, normalizeIdentifier, parseAtom, substituteAtom } from '../rules/ruleParser.ts';
import { buildNaturalFactStatement } from '../explanationEngine/proofBuilder.ts';

interface BackwardSolution {
  bindings: Record<string, string>;
  matchedFacts: KnowledgeFact[];
  supportingFacts: KnowledgeFact[];
  appliedRules: LogicalRule[];
  proofNode: ProofNode;
}

function createStepId(prefix: string, counter: { value: number }): string {
  counter.value += 1;
  return `${prefix}_${counter.value}`;
}

function unifyTwoAtoms(
  goalAtom: LogicalAtom,
  ruleConclusion: LogicalAtom
): { ruleToGoalBindings: Record<string, string> } | null {
  if (goalAtom.predicate.toLowerCase() !== ruleConclusion.predicate.toLowerCase()) {
    return null;
  }

  const ruleToGoalBindings: Record<string, string> = {};

  if (!isVariable(goalAtom.subject)) {
    if (isVariable(ruleConclusion.subject)) {
      ruleToGoalBindings[ruleConclusion.subject] = normalizeIdentifier(goalAtom.subject);
    } else if (normalizeIdentifier(ruleConclusion.subject) !== normalizeIdentifier(goalAtom.subject)) {
      return null;
    }
  }

  if (!isVariable(goalAtom.object)) {
    if (isVariable(ruleConclusion.object)) {
      const existing = ruleToGoalBindings[ruleConclusion.object];
      const targetObj = normalizeIdentifier(goalAtom.object);
      if (existing !== undefined && existing !== targetObj) {
        return null;
      }
      ruleToGoalBindings[ruleConclusion.object] = targetObj;
    } else if (normalizeIdentifier(ruleConclusion.object) !== normalizeIdentifier(goalAtom.object)) {
      return null;
    }
  }

  return { ruleToGoalBindings };
}

function extractGoalBindings(
  goalAtom: LogicalAtom,
  concreteSubject: string,
  concreteObject: string
): Record<string, string> | null {
  const bindings: Record<string, string> = {};
  if (isVariable(goalAtom.subject)) {
    bindings[goalAtom.subject] = concreteSubject;
  } else if (normalizeIdentifier(goalAtom.subject) !== concreteSubject) {
    return null;
  }

  if (isVariable(goalAtom.object)) {
    if (bindings[goalAtom.object] !== undefined && bindings[goalAtom.object] !== concreteObject) {
      return null;
    }
    bindings[goalAtom.object] = concreteObject;
  } else if (normalizeIdentifier(goalAtom.object) !== concreteObject) {
    return null;
  }

  return bindings;
}

function proveConditionsList(
  conditions: LogicalAtom[],
  index: number,
  currentRuleBindings: Record<string, string>,
  storedFacts: KnowledgeFact[],
  rules: LogicalRule[],
  labelLookup: Map<string, string>,
  visitedGoals: Set<string>,
  counter: { value: number },
  depth: number
): Array<{
  bindings: Record<string, string>;
  supportingFacts: KnowledgeFact[];
  appliedRules: LogicalRule[];
  childNodes: ProofNode[];
}> {
  if (index >= conditions.length) {
    return [
      {
        bindings: currentRuleBindings,
        supportingFacts: [],
        appliedRules: [],
        childNodes: [],
      },
    ];
  }

  const nextSubgoal = substituteAtom(conditions[index], currentRuleBindings);
  const subSolutions = proveGoal(
    nextSubgoal,
    storedFacts,
    rules,
    labelLookup,
    visitedGoals,
    counter,
    depth + 1
  );

  const combined: Array<{
    bindings: Record<string, string>;
    supportingFacts: KnowledgeFact[];
    appliedRules: LogicalRule[];
    childNodes: ProofNode[];
  }> = [];

  for (const subSol of subSolutions) {
    const mergedRuleBindings: Record<string, string> = { ...currentRuleBindings };
    for (const [k, v] of Object.entries(subSol.bindings)) {
      mergedRuleBindings[k] = v;
    }

    const rest = proveConditionsList(
      conditions,
      index + 1,
      mergedRuleBindings,
      storedFacts,
      rules,
      labelLookup,
      visitedGoals,
      counter,
      depth
    );

    for (const r of rest) {
      combined.push({
        bindings: r.bindings,
        supportingFacts: [...subSol.supportingFacts, ...r.supportingFacts],
        appliedRules: [...subSol.appliedRules, ...r.appliedRules],
        childNodes: [subSol.proofNode, ...r.childNodes],
      });
    }
  }

  return combined;
}

function proveGoal(
  goalAtom: LogicalAtom,
  storedFacts: KnowledgeFact[],
  rules: LogicalRule[],
  labelLookup: Map<string, string>,
  visitedGoals: Set<string>,
  counter: { value: number },
  depth: number
): BackwardSolution[] {
  if (depth > 8) {
    return [];
  }

  const goalKey = `${goalAtom.predicate}(${goalAtom.subject},${goalAtom.object})`;
  if (visitedGoals.has(goalKey)) {
    return [];
  }

  const nextVisited = new Set(visitedGoals);
  nextVisited.add(goalKey);

  const solutions: BackwardSolution[] = [];
  const seenSolutionKeys = new Set<string>();

  // 1. Direct lookup against stored facts
  for (const fact of storedFacts) {
    if (fact.predicate.toLowerCase() !== goalAtom.predicate.toLowerCase()) {
      continue;
    }
    const factSubj = normalizeIdentifier(fact.subjectId);
    const factObj = normalizeIdentifier(fact.objectId);
    const bindings = extractGoalBindings(goalAtom, factSubj, factObj);
    if (!bindings) {
      continue;
    }

    const sig = factSignature(fact.predicate, factSubj, factObj);
    if (seenSolutionKeys.has(sig)) {
      continue;
    }
    seenSolutionKeys.add(sig);

    solutions.push({
      bindings,
      matchedFacts: [fact],
      supportingFacts: [fact],
      appliedRules: [],
      proofNode: {
        id: createStepId('fact', counter),
        type: 'fact',
        label: buildNaturalFactStatement(fact.predicate, fact.subjectLabel, fact.objectLabel),
        detail: `Stored Fact (${fact.category})`,
        predicateForm: formatPredicateNotation(fact.predicate, fact.subjectLabel, fact.objectLabel),
        children: [],
      },
    });
  }

  // 2. Rule-based backward chaining
  const activeRules = rules.filter((r) => r.enabled);
  for (const rule of activeRules) {
    const parsedConclusion = parseAtom(rule.conclusion);
    const parsedConditions = rule.conditions.map(parseAtom);
    if (!parsedConclusion || parsedConditions.some((c) => c === null)) {
      continue;
    }

    const unification = unifyTwoAtoms(goalAtom, parsedConclusion);
    if (!unification) {
      continue;
    }

    const conditionResults = proveConditionsList(
      parsedConditions as LogicalAtom[],
      0,
      unification.ruleToGoalBindings,
      storedFacts,
      rules,
      labelLookup,
      nextVisited,
      counter,
      depth
    );

    for (const condRes of conditionResults) {
      const concreteConclusion = substituteAtom(parsedConclusion, condRes.bindings);
      if (isVariable(concreteConclusion.subject) || isVariable(concreteConclusion.object)) {
        continue;
      }

      const goalBindings = extractGoalBindings(
        goalAtom,
        concreteConclusion.subject,
        concreteConclusion.object
      );
      if (!goalBindings) {
        continue;
      }

      const sig = factSignature(
        concreteConclusion.predicate,
        concreteConclusion.subject,
        concreteConclusion.object
      );
      if (seenSolutionKeys.has(sig)) {
        continue;
      }
      seenSolutionKeys.add(sig);

      const subjLabel = labelLookup.get(concreteConclusion.subject) || concreteConclusion.subject;
      const objLabel = labelLookup.get(concreteConclusion.object) || concreteConclusion.object;

      const derivedFact: KnowledgeFact = {
        id: `bc_${rule.ruleCode.toLowerCase()}_${concreteConclusion.subject}_${concreteConclusion.object}`,
        predicate: concreteConclusion.predicate,
        subjectId: concreteConclusion.subject,
        subjectLabel: subjLabel,
        objectId: concreteConclusion.object,
        objectLabel: objLabel,
        category: 'Inferred',
        sourceEntity: rule.ruleCode,
        createdAt: new Date().toISOString(),
        isInferred: true,
        derivedByRuleId: rule.id,
        derivedByRuleCode: rule.ruleCode,
        derivedByRuleName: rule.name,
        supportingFactIds: condRes.supportingFacts.map((f) => f.id),
      };

      const ruleNode: ProofNode = {
        id: createStepId('rule', counter),
        type: 'rule',
        label: `Apply ${rule.ruleCode.replace('_', ' ')} – ${rule.name}`,
        detail: rule.description,
        predicateForm: `${rule.conditions.join(' ∧ ')} ⇒ ${rule.conclusion}`,
        children: condRes.childNodes,
      };

      const conclusionNode: ProofNode = {
        id: createStepId('conclusion', counter),
        type: 'conclusion',
        label: buildNaturalFactStatement(derivedFact.predicate, subjLabel, objLabel),
        detail: `Inferred via ${rule.name}`,
        predicateForm: formatPredicateNotation(derivedFact.predicate, subjLabel, objLabel),
        children: [ruleNode],
      };

      solutions.push({
        bindings: goalBindings,
        matchedFacts: [derivedFact],
        supportingFacts: condRes.supportingFacts,
        appliedRules: [rule, ...condRes.appliedRules],
        proofNode: conclusionNode,
      });
    }
  }

  return solutions;
}

export function runBackwardChaining(
  goalExpression: string,
  storedFacts: KnowledgeFact[],
  rules: LogicalRule[]
): BackwardChainingResult {
  const parsedGoal = parseAtom(goalExpression);
  if (!parsedGoal) {
    return {
      goal: goalExpression,
      proven: false,
      bindings: [],
      matchedFacts: [],
      supportingFacts: [],
      appliedRules: [],
      proofTrees: [
        {
          id: 'failure_syntax',
          type: 'failure',
          label: 'Invalid Goal Predicate Syntax',
          detail: 'Use predicate notation such as course_available_to(Aarav, Machine_Learning) or belongs_to(?student, AIML).',
          children: [],
        },
      ],
      steps: [],
    };
  }

  const labelLookup = buildLabelLookup(storedFacts);
  const counter = { value: 0 };
  const solutions = proveGoal(
    parsedGoal,
    storedFacts,
    rules,
    labelLookup,
    new Set<string>(),
    counter,
    0
  );

  const uniqueSupportingFactsMap = new Map<string, KnowledgeFact>();
  const uniqueRulesMap = new Map<string, LogicalRule>();
  const matchedFacts: KnowledgeFact[] = [];
  const bindings: Record<string, string>[] = [];
  const proofTrees: ProofNode[] = [];

  for (const sol of solutions) {
    bindings.push(sol.bindings);
    matchedFacts.push(...sol.matchedFacts);
    proofTrees.push(sol.proofNode);
    for (const f of sol.supportingFacts) {
      uniqueSupportingFactsMap.set(f.id, f);
    }
    for (const r of sol.appliedRules) {
      uniqueRulesMap.set(r.id, r);
    }
  }

  const supportingFacts = Array.from(uniqueSupportingFactsMap.values());
  const appliedRules = Array.from(uniqueRulesMap.values());

  const steps: ExplanationStep[] = [];
  let stepCounter = 0;

  for (const fact of supportingFacts) {
    stepCounter += 1;
    steps.push({
      stepNumber: stepCounter,
      title: `Supporting Fact ${stepCounter}`,
      description: buildNaturalFactStatement(fact.predicate, fact.subjectLabel, fact.objectLabel),
      predicateNotation: formatPredicateNotation(fact.predicate, fact.subjectLabel, fact.objectLabel),
      kind: 'fact',
    });
  }

  for (const rule of appliedRules) {
    stepCounter += 1;
    steps.push({
      stepNumber: stepCounter,
      title: `Apply ${rule.ruleCode.replace('_', ' ')} – ${rule.name}`,
      description: rule.description,
      predicateNotation: `${rule.conditions.join(' ∧ ')} ⇒ ${rule.conclusion}`,
      kind: 'rule',
    });
  }

  for (const mf of matchedFacts) {
    stepCounter += 1;
    steps.push({
      stepNumber: stepCounter,
      title: 'Conclusion',
      description: buildNaturalFactStatement(mf.predicate, mf.subjectLabel, mf.objectLabel),
      predicateNotation: formatPredicateNotation(mf.predicate, mf.subjectLabel, mf.objectLabel),
      kind: 'conclusion',
    });
  }

  return {
    goal: goalExpression,
    proven: solutions.length > 0,
    bindings,
    matchedFacts,
    supportingFacts,
    appliedRules,
    proofTrees,
    steps,
  };
}
