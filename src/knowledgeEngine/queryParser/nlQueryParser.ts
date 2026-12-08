import type {
  EntityReference,
  ExplanationStep,
  KnowledgeFact,
  LogicalRule,
  ProofNode,
  QueryAnswerResult,
} from '../types.ts';
import { runBackwardChaining } from '../backwardChaining/backwardChainer.ts';
import { formatPredicateNotation, normalizeIdentifier } from '../rules/ruleParser.ts';
import { buildNaturalFactStatement } from '../explanationEngine/proofBuilder.ts';

function findEntityInQuestion(
  questionLower: string,
  entities: EntityReference[],
  preferredTypes?: EntityReference['type'][]
): EntityReference | null {
  const candidates = preferredTypes
    ? entities.filter((e) => preferredTypes.includes(e.type))
    : entities;

  // Sort longest labels first to prevent partial substring collisions
  const sorted = [...candidates].sort((a, b) => b.label.length - a.label.length);

  for (const entity of sorted) {
    const labelLower = entity.label.toLowerCase();
    const normLabel = normalizeIdentifier(entity.label);
    const normQuestion = normalizeIdentifier(questionLower);
    if (
      questionLower.includes(labelLower) ||
      questionLower.includes(labelLower.replace(/\./g, '')) ||
      normQuestion.includes(normLabel)
    ) {
      return entity;
    }
  }
  return null;
}

function buildInsufficientKnowledgeResult(
  question: string,
  structuredQuery: string,
  reason: string
): QueryAnswerResult {
  return {
    question,
    structuredQuery,
    reasoningMode: 'backward',
    status: 'insufficient_knowledge',
    answer: `The available university knowledge base does not contain enough information to answer "${question}". ${reason}`,
    matchedItems: [],
    supportingFacts: [],
    appliedRules: [],
    explanationSteps: [],
    proofTrees: [],
    reason,
  };
}

export function answerNaturalLanguageQuery(
  rawQuestion: string,
  entities: EntityReference[],
  storedFacts: KnowledgeFact[],
  rules: LogicalRule[]
): QueryAnswerResult {
  const question = rawQuestion.trim();
  if (!question) {
    return buildInsufficientKnowledgeResult(
      question,
      'none',
      'Please enter a valid question about students, faculty, departments, or courses.'
    );
  }

  const q = question.toLowerCase();

  // Pattern 1: Compound query - "Which courses are taught by faculty members of the <Dept> department?"
  if (
    (q.includes('course') || q.includes('courses')) &&
    (q.includes('taught by faculty') || q.includes('taught by professors') || (q.includes('faculty') && q.includes('teach')))
  ) {
    const dept = findEntityInQuestion(q, entities, ['department']);
    if (!dept) {
      return buildInsufficientKnowledgeResult(
        question,
        'teaches(?faculty, ?course) ∧ faculty_associated_with(?faculty, ?department)',
        'No matching department in the knowledge base was identified in the question.'
      );
    }

    const structuredQuery = `faculty_associated_with(?faculty, ${dept.label}) ∧ teaches(?faculty, ?course)`;
    // Check both assigned_to/heads and inferred faculty_associated_with
    const assocResult = runBackwardChaining(
      `faculty_associated_with(?faculty, ${dept.id})`,
      storedFacts,
      rules
    );
    const assignedResult = runBackwardChaining(
      `assigned_to(?faculty, ${dept.id})`,
      storedFacts,
      rules
    );
    const headsResult = runBackwardChaining(
      `heads(?faculty, ${dept.id})`,
      storedFacts,
      rules
    );

    const facultyIds = new Set<string>();
    const supportingMap = new Map<string, KnowledgeFact>();
    const rulesMap = new Map<string, LogicalRule>();
    const proofTrees: ProofNode[] = [];

    for (const res of [assocResult, assignedResult, headsResult]) {
      for (const b of res.bindings) {
        if (b['?faculty']) facultyIds.add(b['?faculty']);
      }
      for (const f of res.supportingFacts) supportingMap.set(f.id, f);
      for (const r of res.appliedRules) rulesMap.set(r.id, r);
      proofTrees.push(...res.proofTrees);
    }

    const matchedCourses: Array<{ id: string; label: string; type: string }> = [];
    const seenCourseIds = new Set<string>();

    for (const fid of facultyIds) {
      const teachesRes = runBackwardChaining(`teaches(${fid}, ?course)`, storedFacts, rules);
      for (const mf of teachesRes.matchedFacts) {
        if (!seenCourseIds.has(mf.objectId)) {
          seenCourseIds.add(mf.objectId);
          matchedCourses.push({ id: mf.objectId, label: mf.objectLabel, type: 'course' });
        }
      }
      for (const f of teachesRes.supportingFacts) supportingMap.set(f.id, f);
      for (const r of teachesRes.appliedRules) rulesMap.set(r.id, r);
      proofTrees.push(...teachesRes.proofTrees);
    }

    if (matchedCourses.length === 0) {
      return buildInsufficientKnowledgeResult(
        question,
        structuredQuery,
        `No courses taught by faculty associated with ${dept.label} were found in stored facts or active inference rules.`
      );
    }

    const supportingFacts = Array.from(supportingMap.values());
    const appliedRules = Array.from(rulesMap.values());
    const steps: ExplanationStep[] = supportingFacts.map((f, idx) => ({
      stepNumber: idx + 1,
      title: `Supporting Fact ${idx + 1}`,
      description: buildNaturalFactStatement(f.predicate, f.subjectLabel, f.objectLabel),
      predicateNotation: formatPredicateNotation(f.predicate, f.subjectLabel, f.objectLabel),
      kind: 'fact',
    }));
    appliedRules.forEach((r, idx) => {
      steps.push({
        stepNumber: supportingFacts.length + idx + 1,
        title: `Apply ${r.ruleCode.replace('_', ' ')} – ${r.name}`,
        description: r.description,
        predicateNotation: `${r.conditions.join(' ∧ ')} ⇒ ${r.conclusion}`,
        kind: 'rule',
      });
    });
    steps.push({
      stepNumber: steps.length + 1,
      title: 'Conclusion',
      description: `Courses taught by ${dept.label} faculty: ${matchedCourses.map((c) => c.label).join(', ')}.`,
      kind: 'conclusion',
    });

    return {
      question,
      structuredQuery,
      reasoningMode: 'forward',
      status: 'answered',
      answer: matchedCourses.map((c) => c.label).join(', '),
      matchedItems: matchedCourses,
      supportingFacts,
      appliedRules,
      explanationSteps: steps,
      proofTrees,
    };
  }

  // Pattern 2: Boolean access check - "Does <Student> have access to <Course>?" / "Is <Course> available to <Student>?"
  if (
    (q.includes('does ') || q.includes('is ') || q.includes('can ')) &&
    (q.includes('access to') || q.includes('available to'))
  ) {
    const student = findEntityInQuestion(q, entities, ['student']);
    const course = findEntityInQuestion(q, entities, ['course']);
    if (!student || !course) {
      return buildInsufficientKnowledgeResult(
        question,
        'course_available_to(?student, ?course)',
        'Could not resolve both a known student and a known course from the knowledge base.'
      );
    }

    const goal = `course_available_to(${student.id}, ${course.id})`;
    const bc = runBackwardChaining(goal, storedFacts, rules);

    if (!bc.proven) {
      return buildInsufficientKnowledgeResult(
        question,
        goal,
        `Backward chaining checked belongs_to(${student.label}, ?dept) and offers(?dept, ${course.label}), but could not satisfy the required premises.`
      );
    }

    return {
      question,
      structuredQuery: goal,
      reasoningMode: 'backward',
      status: 'answered',
      answer: `Yes — ${course.label} is available to ${student.label}.`,
      matchedItems: [{ id: course.id, label: course.label, type: 'course' }],
      supportingFacts: bc.supportingFacts,
      appliedRules: bc.appliedRules,
      explanationSteps: bc.steps,
      proofTrees: bc.proofTrees,
    };
  }

  // Pattern 3: "Which courses are available to <Student>?"
  if ((q.includes('course') || q.includes('courses')) && q.includes('available to')) {
    const student = findEntityInQuestion(q, entities, ['student']);
    if (!student) {
      return buildInsufficientKnowledgeResult(
        question,
        'course_available_to(?student, ?course)',
        'No known student matching the question exists in the knowledge base.'
      );
    }

    const goal = `course_available_to(${student.id}, ?course)`;
    const bc = runBackwardChaining(goal, storedFacts, rules);
    if (!bc.proven) {
      return buildInsufficientKnowledgeResult(
        question,
        goal,
        `No department course offerings could be derived for ${student.label} (Rule 4 may be disabled or missing facts).`
      );
    }

    const items = bc.matchedFacts.map((f) => ({
      id: f.objectId,
      label: f.objectLabel,
      type: 'course',
    }));

    return {
      question,
      structuredQuery: goal,
      reasoningMode: 'backward',
      status: 'answered',
      answer: items.map((i) => i.label).join(', '),
      matchedItems: items,
      supportingFacts: bc.supportingFacts,
      appliedRules: bc.appliedRules,
      explanationSteps: bc.steps,
      proofTrees: bc.proofTrees,
    };
  }

  // Pattern 4: "Which students belong to <Department>?"
  if (q.includes('student') && (q.includes('belong') || q.includes('in ') || q.includes('department'))) {
    const dept = findEntityInQuestion(q, entities, ['department']);
    if (!dept) {
      return buildInsufficientKnowledgeResult(
        question,
        'belongs_to(?student, ?department)',
        'No known department matching the question exists in the knowledge base.'
      );
    }

    const goal = `belongs_to(?student, ${dept.id})`;
    const bc = runBackwardChaining(goal, storedFacts, rules);
    if (!bc.proven) {
      return buildInsufficientKnowledgeResult(
        question,
        goal,
        `No students are currently recorded as belonging to ${dept.label}.`
      );
    }

    const items = bc.matchedFacts.map((f) => ({
      id: f.subjectId,
      label: f.subjectLabel,
      type: 'student',
    }));

    return {
      question,
      structuredQuery: goal,
      reasoningMode: 'direct',
      status: 'answered',
      answer: items.map((i) => i.label).join(', '),
      matchedItems: items,
      supportingFacts: bc.supportingFacts,
      appliedRules: bc.appliedRules,
      explanationSteps: bc.steps,
      proofTrees: bc.proofTrees,
    };
  }

  // Pattern 5: "Which students are enrolled in <Course>?"
  if (q.includes('student') && q.includes('enrolled')) {
    const course = findEntityInQuestion(q, entities, ['course']);
    if (!course) {
      return buildInsufficientKnowledgeResult(
        question,
        'enrolled_in(?student, ?course)',
        'No known course matching the question exists in the knowledge base.'
      );
    }

    const goal = `enrolled_in(?student, ${course.id})`;
    const bc = runBackwardChaining(goal, storedFacts, rules);
    if (!bc.proven) {
      return buildInsufficientKnowledgeResult(
        question,
        goal,
        `No student enrollments for ${course.label} are recorded in the knowledge base.`
      );
    }

    const items = bc.matchedFacts.map((f) => ({
      id: f.subjectId,
      label: f.subjectLabel,
      type: 'student',
    }));

    return {
      question,
      structuredQuery: goal,
      reasoningMode: 'direct',
      status: 'answered',
      answer: items.map((i) => i.label).join(', '),
      matchedItems: items,
      supportingFacts: bc.supportingFacts,
      appliedRules: bc.appliedRules,
      explanationSteps: bc.steps,
      proofTrees: bc.proofTrees,
    };
  }

  // Pattern 6: "Which courses are offered by <Department>?"
  if ((q.includes('course') || q.includes('courses')) && q.includes('offered')) {
    const dept = findEntityInQuestion(q, entities, ['department']);
    if (!dept) {
      return buildInsufficientKnowledgeResult(
        question,
        'offers(?department, ?course)',
        'No known department matching the question exists in the knowledge base.'
      );
    }

    const goal = `offers(${dept.id}, ?course)`;
    const bc = runBackwardChaining(goal, storedFacts, rules);
    if (!bc.proven) {
      return buildInsufficientKnowledgeResult(
        question,
        goal,
        `No courses offered by ${dept.label} are recorded in the knowledge base.`
      );
    }

    const items = bc.matchedFacts.map((f) => ({
      id: f.objectId,
      label: f.objectLabel,
      type: 'course',
    }));

    return {
      question,
      structuredQuery: goal,
      reasoningMode: 'direct',
      status: 'answered',
      answer: items.map((i) => i.label).join(', '),
      matchedItems: items,
      supportingFacts: bc.supportingFacts,
      appliedRules: bc.appliedRules,
      explanationSteps: bc.steps,
      proofTrees: bc.proofTrees,
    };
  }

  // Pattern 7: "Who teaches <Course>?" / "Which faculty members teach <Course>?"
  if ((q.includes('who') || q.includes('faculty')) && q.includes('teach')) {
    const course = findEntityInQuestion(q, entities, ['course']);
    if (!course) {
      return buildInsufficientKnowledgeResult(
        question,
        'teaches(?faculty, ?course)',
        'No known course matching the question exists in the knowledge base.'
      );
    }

    // Prefer Rule 2 if enabled to show responsible faculty inference, or direct teaches
    const directBc = runBackwardChaining(`teaches(?faculty, ${course.id})`, storedFacts, rules);
    const ruleBc = runBackwardChaining(`responsible_faculty(?faculty, ${course.id})`, storedFacts, rules);
    const chosen = ruleBc.proven ? ruleBc : directBc;

    if (!chosen.proven) {
      return buildInsufficientKnowledgeResult(
        question,
        `teaches(?faculty, ${course.id})`,
        `No faculty member is currently assigned to teach ${course.label}.`
      );
    }

    const items = chosen.matchedFacts.map((f) => ({
      id: f.subjectId,
      label: f.subjectLabel,
      type: 'faculty',
    }));

    return {
      question,
      structuredQuery: chosen.goal,
      reasoningMode: ruleBc.proven ? 'backward' : 'direct',
      status: 'answered',
      answer: items.map((i) => i.label).join(', '),
      matchedItems: items,
      supportingFacts: chosen.supportingFacts,
      appliedRules: chosen.appliedRules,
      explanationSteps: chosen.steps,
      proofTrees: chosen.proofTrees,
    };
  }

  // Pattern 8: "Who is the head of <Department>?"
  if (q.includes('head') && (q.includes('who') || q.includes('faculty'))) {
    const dept = findEntityInQuestion(q, entities, ['department']);
    if (!dept) {
      return buildInsufficientKnowledgeResult(
        question,
        'heads(?faculty, ?department)',
        'No known department matching the question exists in the knowledge base.'
      );
    }

    const ruleBc = runBackwardChaining(`department_head(?faculty, ${dept.id})`, storedFacts, rules);
    const directBc = runBackwardChaining(`heads(?faculty, ${dept.id})`, storedFacts, rules);
    const chosen = ruleBc.proven ? ruleBc : directBc;

    if (!chosen.proven) {
      return buildInsufficientKnowledgeResult(
        question,
        `heads(?faculty, ${dept.id})`,
        `No head of department is recorded for ${dept.label}.`
      );
    }

    const items = chosen.matchedFacts.map((f) => ({
      id: f.subjectId,
      label: f.subjectLabel,
      type: 'faculty',
    }));

    return {
      question,
      structuredQuery: chosen.goal,
      reasoningMode: ruleBc.proven ? 'backward' : 'direct',
      status: 'answered',
      answer: items.map((i) => i.label).join(', '),
      matchedItems: items,
      supportingFacts: chosen.supportingFacts,
      appliedRules: chosen.appliedRules,
      explanationSteps: chosen.steps,
      proofTrees: chosen.proofTrees,
    };
  }

  // Pattern 9: "Which department does <Faculty | Student> belong to?"
  if (q.includes('which department') || (q.includes('department') && (q.includes('belong') || q.includes('associated')))) {
    const faculty = findEntityInQuestion(q, entities, ['faculty']);
    if (faculty) {
      const assignedBc = runBackwardChaining(`assigned_to(${faculty.id}, ?department)`, storedFacts, rules);
      const headsBc = runBackwardChaining(`heads(${faculty.id}, ?department)`, storedFacts, rules);
      const inferredBc = runBackwardChaining(`faculty_associated_with(${faculty.id}, ?department)`, storedFacts, rules);

      const chosen = assignedBc.proven ? assignedBc : inferredBc.proven ? inferredBc : headsBc;
      if (!chosen.proven) {
        return buildInsufficientKnowledgeResult(
          question,
          `faculty_associated_with(${faculty.id}, ?department)`,
          `No department affiliation or teaching-based association could be derived for ${faculty.label}.`
        );
      }

      const itemsMap = new Map<string, { id: string; label: string; type: string }>();
      for (const mf of chosen.matchedFacts) {
        itemsMap.set(mf.objectId, { id: mf.objectId, label: mf.objectLabel, type: 'department' });
      }
      const items = Array.from(itemsMap.values());

      return {
        question,
        structuredQuery: chosen.goal,
        reasoningMode: chosen === inferredBc ? 'backward' : 'direct',
        status: 'answered',
        answer: items.map((i) => i.label).join(', '),
        matchedItems: items,
        supportingFacts: chosen.supportingFacts,
        appliedRules: chosen.appliedRules,
        explanationSteps: chosen.steps,
        proofTrees: chosen.proofTrees,
      };
    }

    const student = findEntityInQuestion(q, entities, ['student']);
    if (student) {
      const bc = runBackwardChaining(`student_department(${student.id}, ?department)`, storedFacts, rules);
      const directBc = runBackwardChaining(`belongs_to(${student.id}, ?department)`, storedFacts, rules);
      const chosen = bc.proven ? bc : directBc;
      if (!chosen.proven) {
        return buildInsufficientKnowledgeResult(
          question,
          `belongs_to(${student.id}, ?department)`,
          `No department membership is recorded for ${student.label}.`
        );
      }
      const items = chosen.matchedFacts.map((f) => ({
        id: f.objectId,
        label: f.objectLabel,
        type: 'department',
      }));
      return {
        question,
        structuredQuery: chosen.goal,
        reasoningMode: chosen === bc ? 'backward' : 'direct',
        status: 'answered',
        answer: items.map((i) => i.label).join(', '),
        matchedItems: items,
        supportingFacts: chosen.supportingFacts,
        appliedRules: chosen.appliedRules,
        explanationSteps: chosen.steps,
        proofTrees: chosen.proofTrees,
      };
    }
  }

  return buildInsufficientKnowledgeResult(
    question,
    'unresolved_query',
    'Try asking about student memberships, course offerings, faculty assignments, department heads, or course availability.'
  );
}
