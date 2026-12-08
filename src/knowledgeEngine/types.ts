export type PredicateName =
  | 'belongs_to'
  | 'teaches'
  | 'enrolled_in'
  | 'offers'
  | 'heads'
  | 'assigned_to'
  | 'student_department'
  | 'responsible_faculty'
  | 'department_course'
  | 'course_available_to'
  | 'faculty_associated_with'
  | 'department_head'
  | string;

export type FactCategory =
  | 'Membership'
  | 'Teaching'
  | 'Enrollment'
  | 'Curriculum'
  | 'Leadership'
  | 'Affiliation'
  | 'Inferred';

export interface KnowledgeFact {
  id: string;
  predicate: PredicateName;
  subjectId: string;
  subjectLabel: string;
  objectId: string;
  objectLabel: string;
  category: FactCategory | string;
  sourceEntity: string;
  createdAt: string;
  isInferred?: boolean;
  derivedByRuleId?: string;
  derivedByRuleCode?: string;
  derivedByRuleName?: string;
  supportingFactIds?: string[];
  iteration?: number;
}

export interface LogicalAtom {
  predicate: string;
  subject: string;
  object: string;
}

export interface LogicalRule {
  id: string;
  ruleCode: string;
  name: string;
  description: string;
  conditions: string[];
  conclusion: string;
  enabled: boolean;
  isSystemDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface EntityReference {
  id: string;
  label: string;
  type: 'student' | 'faculty' | 'department' | 'course';
}

export interface ForwardIterationStep {
  iteration: number;
  ruleId: string;
  ruleCode: string;
  ruleName: string;
  derivedFact: KnowledgeFact;
  matchedFacts: KnowledgeFact[];
  explanation: string;
}

export interface ForwardChainingResult {
  storedFactsCount: number;
  inferredFacts: KnowledgeFact[];
  allFacts: KnowledgeFact[];
  iterations: number;
  steps: ForwardIterationStep[];
  rulesEvaluated: number;
}

export interface ProofNode {
  id: string;
  type: 'goal' | 'rule' | 'fact' | 'conclusion' | 'failure';
  label: string;
  detail: string;
  predicateForm?: string;
  children: ProofNode[];
}

export interface ExplanationStep {
  stepNumber: number;
  title: string;
  description: string;
  predicateNotation?: string;
  kind: 'fact' | 'rule' | 'conclusion';
}

export interface BackwardChainingResult {
  goal: string;
  proven: boolean;
  bindings: Record<string, string>[];
  matchedFacts: KnowledgeFact[];
  supportingFacts: KnowledgeFact[];
  appliedRules: LogicalRule[];
  proofTrees: ProofNode[];
  steps: ExplanationStep[];
}

export type QueryStatus = 'answered' | 'insufficient_knowledge' | 'ambiguous';

export interface QueryAnswerResult {
  question: string;
  structuredQuery: string;
  reasoningMode: 'forward' | 'backward' | 'direct';
  status: QueryStatus;
  answer: string;
  matchedItems: Array<{ id: string; label: string; type?: string }>;
  supportingFacts: KnowledgeFact[];
  appliedRules: LogicalRule[];
  explanationSteps: ExplanationStep[];
  proofTrees: ProofNode[];
  reason?: string;
}
