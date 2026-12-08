import {
  answerNaturalLanguageQuery,
  runBackwardChaining,
  runForwardChaining,
  validateRuleSyntax,
} from '../../src/knowledgeEngine/engine.ts';
import type {
  BackwardChainingResult,
  EntityReference,
  ForwardChainingResult,
  KnowledgeFact,
  LogicalRule,
  QueryAnswerResult,
} from '../../src/knowledgeEngine/types.ts';

export const krrService = {
  executeForwardChaining(facts: KnowledgeFact[], rules: LogicalRule[]): ForwardChainingResult {
    return runForwardChaining(facts, rules);
  },

  executeBackwardChaining(
    goal: string,
    facts: KnowledgeFact[],
    rules: LogicalRule[]
  ): BackwardChainingResult {
    return runBackwardChaining(goal, facts, rules);
  },

  executeNaturalQuery(
    question: string,
    entities: EntityReference[],
    facts: KnowledgeFact[],
    rules: LogicalRule[]
  ): QueryAnswerResult {
    return answerNaturalLanguageQuery(question, entities, facts, rules);
  },

  testRuleAgainstFacts(
    rule: LogicalRule,
    facts: KnowledgeFact[]
  ): { valid: boolean; error?: string; result?: ForwardChainingResult } {
    const check = validateRuleSyntax(rule.conditions, rule.conclusion);
    if (!check.valid) {
      return { valid: false, error: check.error };
    }
    const result = runForwardChaining(facts, [{ ...rule, enabled: true }]);
    return { valid: true, result };
  },
};
