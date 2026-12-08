import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answerNaturalLanguageQuery,
  DEFAULT_LOGICAL_RULES,
  runBackwardChaining,
  runForwardChaining,
  validateRuleSyntax,
} from './engine';
import type { EntityReference, KnowledgeFact, LogicalRule } from './types';

const TEST_ENTITIES: EntityReference[] = [
  { id: 'aarav', label: 'Aarav', type: 'student' },
  { id: 'rohan', label: 'Rohan', type: 'student' },
  { id: 'priya', label: 'Priya', type: 'student' },
  { id: 'dr_rahul', label: 'Dr. Rahul', type: 'faculty' },
  { id: 'dr_meera', label: 'Dr. Meera', type: 'faculty' },
  { id: 'aiml', label: 'AIML', type: 'department' },
  { id: 'computer_science', label: 'Computer Science', type: 'department' },
  { id: 'electronics', label: 'Electronics', type: 'department' },
  { id: 'python', label: 'Python', type: 'course' },
  { id: 'machine_learning', label: 'Machine Learning', type: 'course' },
  { id: 'data_structures', label: 'Data Structures', type: 'course' },
];

const TEST_FACTS: KnowledgeFact[] = [
  { id: 'f1', predicate: 'belongs_to', subjectId: 'aarav', subjectLabel: 'Aarav', objectId: 'aiml', objectLabel: 'AIML', category: 'Membership', sourceEntity: 'aarav', createdAt: '2026-12-01T00:00:00Z' },
  { id: 'f2', predicate: 'belongs_to', subjectId: 'rohan', subjectLabel: 'Rohan', objectId: 'computer_science', objectLabel: 'Computer Science', category: 'Membership', sourceEntity: 'rohan', createdAt: '2026-12-01T00:00:00Z' },
  { id: 'f3', predicate: 'belongs_to', subjectId: 'priya', subjectLabel: 'Priya', objectId: 'aiml', objectLabel: 'AIML', category: 'Membership', sourceEntity: 'priya', createdAt: '2026-12-01T00:00:00Z' },
  { id: 'f4', predicate: 'teaches', subjectId: 'dr_rahul', subjectLabel: 'Dr. Rahul', objectId: 'python', objectLabel: 'Python', category: 'Teaching', sourceEntity: 'dr_rahul', createdAt: '2026-12-01T00:00:00Z' },
  { id: 'f5', predicate: 'teaches', subjectId: 'dr_meera', subjectLabel: 'Dr. Meera', objectId: 'machine_learning', objectLabel: 'Machine Learning', category: 'Teaching', sourceEntity: 'dr_meera', createdAt: '2026-12-01T00:00:00Z' },
  { id: 'f6', predicate: 'offers', subjectId: 'aiml', subjectLabel: 'AIML', objectId: 'machine_learning', objectLabel: 'Machine Learning', category: 'Curriculum', sourceEntity: 'aiml', createdAt: '2026-12-01T00:00:00Z' },
  { id: 'f7', predicate: 'offers', subjectId: 'aiml', subjectLabel: 'AIML', objectId: 'python', objectLabel: 'Python', category: 'Curriculum', sourceEntity: 'aiml', createdAt: '2026-12-01T00:00:00Z' },
  { id: 'f8', predicate: 'offers', subjectId: 'computer_science', subjectLabel: 'Computer Science', objectId: 'data_structures', objectLabel: 'Data Structures', category: 'Curriculum', sourceEntity: 'computer_science', createdAt: '2026-12-01T00:00:00Z' },
  { id: 'f9', predicate: 'heads', subjectId: 'dr_rahul', subjectLabel: 'Dr. Rahul', objectId: 'aiml', objectLabel: 'AIML', category: 'Leadership', sourceEntity: 'dr_rahul', createdAt: '2026-12-01T00:00:00Z' },
];

test('Forward chaining derives expected conclusions without duplicates', () => {
  const result = runForwardChaining(TEST_FACTS, DEFAULT_LOGICAL_RULES);
  assert.equal(result.storedFactsCount, 9);
  assert.ok(result.inferredFacts.length >= 10);

  const signatures = result.inferredFacts.map((f) => `${f.predicate}(${f.subjectId},${f.objectId})`);
  assert.equal(new Set(signatures).size, signatures.length, 'No duplicate inferred facts');

  assert.ok(signatures.includes('course_available_to(aarav,machine_learning)'));
  assert.ok(signatures.includes('course_available_to(aarav,python)'));
  assert.ok(signatures.includes('course_available_to(rohan,data_structures)'));
  assert.ok(signatures.includes('faculty_associated_with(dr_meera,aiml)'));
  assert.ok(signatures.includes('department_head(dr_rahul,aiml)'));
});

test('Forward chaining prevents infinite loops on cyclic rules', () => {
  const cyclicRules: LogicalRule[] = [
    ...DEFAULT_LOGICAL_RULES,
    {
      id: 'cyclic_1',
      ruleCode: 'RULE_CYCLE',
      name: 'Cyclic Test Rule',
      description: 'Self-referential test',
      conditions: ['belongs_to(?s, ?d)'],
      conclusion: 'belongs_to(?s, ?d)',
      enabled: true,
      isSystemDefault: false,
    },
  ];
  const result = runForwardChaining(TEST_FACTS, cyclicRules, 10);
  assert.ok(result.iterations <= 10);
});

test('Backward chaining proves Aarav access to Machine Learning with Rule 4', () => {
  const bc = runBackwardChaining('course_available_to(Aarav, Machine_Learning)', TEST_FACTS, DEFAULT_LOGICAL_RULES);
  assert.equal(bc.proven, true);
  assert.equal(bc.supportingFacts.length, 2);
  assert.equal(bc.appliedRules[0].ruleCode, 'RULE_4');
});

test('Backward chaining prevents infinite recursion on cyclic rules', () => {
  const cyclicRules: LogicalRule[] = [
    {
      id: 'loop_1',
      ruleCode: 'LOOP_1',
      name: 'Loop 1',
      description: 'Loop test',
      conditions: ['loop_b(?x, ?y)'],
      conclusion: 'loop_a(?x, ?y)',
      enabled: true,
      isSystemDefault: false,
    },
    {
      id: 'loop_2',
      ruleCode: 'LOOP_2',
      name: 'Loop 2',
      description: 'Loop test',
      conditions: ['loop_a(?x, ?y)'],
      conclusion: 'loop_b(?x, ?y)',
      enabled: true,
      isSystemDefault: false,
    },
  ];
  const bc = runBackwardChaining('loop_a(Aarav, AIML)', TEST_FACTS, cyclicRules);
  assert.equal(bc.proven, false);
});

test('Natural language queries return grounded answers for all Section 8 test cases', () => {
  const q1 = answerNaturalLanguageQuery('Which students belong to AIML?', TEST_ENTITIES, TEST_FACTS, DEFAULT_LOGICAL_RULES);
  assert.equal(q1.status, 'answered');
  assert.equal(q1.answer, 'Aarav, Priya');

  const q2 = answerNaturalLanguageQuery('Which courses are offered by AIML?', TEST_ENTITIES, TEST_FACTS, DEFAULT_LOGICAL_RULES);
  assert.equal(q2.status, 'answered');
  assert.equal(q2.answer, 'Machine Learning, Python');

  const q3 = answerNaturalLanguageQuery('Who teaches Python?', TEST_ENTITIES, TEST_FACTS, DEFAULT_LOGICAL_RULES);
  assert.equal(q3.status, 'answered');
  assert.equal(q3.answer, 'Dr. Rahul');

  const q4 = answerNaturalLanguageQuery('Which courses are available to Aarav?', TEST_ENTITIES, TEST_FACTS, DEFAULT_LOGICAL_RULES);
  assert.equal(q4.status, 'answered');
  assert.equal(q4.answer, 'Machine Learning, Python');
  assert.equal(q4.appliedRules[0].ruleCode, 'RULE_4');

  const q5 = answerNaturalLanguageQuery('Who is the head of AIML?', TEST_ENTITIES, TEST_FACTS, DEFAULT_LOGICAL_RULES);
  assert.equal(q5.status, 'answered');
  assert.equal(q5.answer, 'Dr. Rahul');

  const q6 = answerNaturalLanguageQuery('Which students belong to Computer Science?', TEST_ENTITIES, TEST_FACTS, DEFAULT_LOGICAL_RULES);
  assert.equal(q6.status, 'answered');
  assert.equal(q6.answer, 'Rohan');

  const q7 = answerNaturalLanguageQuery('Which courses are taught by faculty members of the AIML department?', TEST_ENTITIES, TEST_FACTS, DEFAULT_LOGICAL_RULES);
  assert.equal(q7.status, 'answered');
  assert.ok(q7.answer.includes('Python'));
});

test('Unsupported questions return insufficient_knowledge without fabricating answers', () => {
  const unsupported = answerNaturalLanguageQuery('What is the campus cafeteria menu today?', TEST_ENTITIES, TEST_FACTS, DEFAULT_LOGICAL_RULES);
  assert.equal(unsupported.status, 'insufficient_knowledge');
  assert.equal(unsupported.matchedItems.length, 0);
});

test('Rule syntax validator catches invalid predicate syntax', () => {
  assert.equal(validateRuleSyntax(['belongs_to(?s, ?d)'], 'student_department(?s, ?d)').valid, true);
  assert.equal(validateRuleSyntax(['invalid_syntax'], 'student_department(?s, ?d)').valid, false);
});
