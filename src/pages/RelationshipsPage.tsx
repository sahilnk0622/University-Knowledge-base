import React, { useMemo, useState } from 'react';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useUniverse } from '../context/UniverseContext';
import { factToReadableString, formatPredicateNotation } from '../knowledgeEngine/engine';
import type { KnowledgeFact } from '../knowledgeEngine/types';

type RelationType = 'belongs_to' | 'teaches' | 'enrolled_in' | 'offers' | 'heads' | 'assigned_to';

const RELATION_CONFIG: Record<
  RelationType,
  {
    label: string;
    category: string;
    subjectType: 'student' | 'faculty' | 'department';
    objectType: 'department' | 'course';
    description: string;
  }
> = {
  belongs_to: {
    label: 'belongs_to(student, department)',
    category: 'Membership',
    subjectType: 'student',
    objectType: 'department',
    description: 'Links a student to their home academic department.',
  },
  teaches: {
    label: 'teaches(faculty, course)',
    category: 'Teaching',
    subjectType: 'faculty',
    objectType: 'course',
    description: 'Assigns a faculty member as instructor for a course.',
  },
  enrolled_in: {
    label: 'enrolled_in(student, course)',
    category: 'Enrollment',
    subjectType: 'student',
    objectType: 'course',
    description: 'Records direct student enrollment in a course.',
  },
  offers: {
    label: 'offers(department, course)',
    category: 'Curriculum',
    subjectType: 'department',
    objectType: 'course',
    description: 'Declares that a department offers a specific course.',
  },
  heads: {
    label: 'heads(faculty, department)',
    category: 'Leadership',
    subjectType: 'faculty',
    objectType: 'department',
    description: 'Designates a faculty member as head of a department.',
  },
  assigned_to: {
    label: 'assigned_to(faculty, department)',
    category: 'Affiliation',
    subjectType: 'faculty',
    objectType: 'department',
    description: 'Affiliates a faculty member directly with a department.',
  },
};

export const RelationshipsPage: React.FC = () => {
  const {
    students,
    faculty,
    departments,
    courses,
    facts,
    forwardResult,
    isBusy,
    addFact,
    deleteFact,
  } = useUniverse();

  const [predicate, setPredicate] = useState<RelationType>('enrolled_in');
  const [subjectId, setSubjectId] = useState('');
  const [objectId, setObjectId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingFact, setDeletingFact] = useState<KnowledgeFact | null>(null);

  const config = RELATION_CONFIG[predicate];

  const subjectOptions = useMemo(() => {
    if (config.subjectType === 'student') {
      return students.map((s) => ({ id: s.studentId, label: s.fullName }));
    }
    if (config.subjectType === 'faculty') {
      return faculty.map((f) => ({ id: f.facultyId, label: f.fullName }));
    }
    return departments.map((d) => ({ id: d.departmentId, label: d.departmentName }));
  }, [config.subjectType, departments, faculty, students]);

  const objectOptions = useMemo(() => {
    if (config.objectType === 'department') {
      return departments.map((d) => ({ id: d.departmentId, label: d.departmentName }));
    }
    return courses.map((c) => ({ id: c.courseId, label: c.courseName }));
  }, [config.objectType, courses, departments]);

  const activeSubjectId = subjectOptions.some((o) => o.id === subjectId)
    ? subjectId
    : subjectOptions[0]?.id || '';
  const activeObjectId = objectOptions.some((o) => o.id === objectId)
    ? objectId
    : objectOptions[0]?.id || '';

  const activeSubjectLabel =
    subjectOptions.find((o) => o.id === activeSubjectId)?.label || activeSubjectId;
  const activeObjectLabel =
    objectOptions.find((o) => o.id === activeObjectId)?.label || activeObjectId;

  const handleEstablish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!activeSubjectId || !activeObjectId) {
      setFormError('Please ensure both subject and object entities exist.');
      return;
    }
    try {
      await addFact({
        predicate,
        subjectId: activeSubjectId,
        subjectLabel: activeSubjectLabel,
        objectId: activeObjectId,
        objectLabel: activeObjectLabel,
        category: config.category,
        sourceEntity: activeSubjectId,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to add relationship.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Relationship Management</h1>
        <p className="text-sm text-[#A3A3A3]">
          Establish ground-truth predicate facts between entities and contrast them with inferred conclusions.
        </p>
      </div>

      {/* Fact Builder Form */}
      <form
        onSubmit={(e) => void handleEstablish(e)}
        className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Establish New Predicate Fact</h2>
            <p className="text-xs text-[#A3A3A3]">{config.description}</p>
          </div>
          {activeSubjectId && activeObjectId && (
            <div className="font-mono text-xs text-[#FFD600] bg-[#1E1E1E] border border-[#303030] px-3 py-1.5 rounded-lg">
              {formatPredicateNotation(predicate, activeSubjectLabel, activeObjectLabel)}
            </div>
          )}
        </div>

        {formError && (
          <div role="alert" className="p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="rel-predicate" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Predicate Type
            </label>
            <select
              id="rel-predicate"
              value={predicate}
              onChange={(e) => {
                setPredicate(e.target.value as RelationType);
                setSubjectId('');
                setObjectId('');
              }}
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            >
              {(Object.keys(RELATION_CONFIG) as RelationType[]).map((key) => (
                <option key={key} value={key}>
                  {RELATION_CONFIG[key].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="rel-subject" className="block text-xs font-medium text-[#A3A3A3] mb-1.5 capitalize">
              Subject ({config.subjectType})
            </label>
            <select
              id="rel-subject"
              value={activeSubjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            >
              {subjectOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="rel-object" className="block text-xs font-medium text-[#A3A3A3] mb-1.5 capitalize">
              Object ({config.objectType})
            </label>
            <select
              id="rel-object"
              value={activeObjectId}
              onChange={(e) => setObjectId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            >
              {objectOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isBusy || !activeSubjectId || !activeObjectId}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Store Relationship Fact
          </button>
        </div>
      </form>

      {/* Side-by-Side Distinction: Stored vs Inferred */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Directly Stored Relationships</h2>
              <p className="text-xs text-[#A3A3A3]">Persisted ground-truth facts ({facts.length})</p>
            </div>
            <Link2 className="w-4 h-4 text-[#FFD600]" />
          </div>

          <div className="divide-y divide-[#303030] max-h-[420px] overflow-y-auto">
            {facts.map((fact) => (
              <div key={fact.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-xs text-[#FFD600] truncate">
                    {factToReadableString(fact)}
                  </div>
                  <div className="text-xs text-[#A3A3A3] mt-0.5">
                    {fact.category} · Source: {fact.sourceEntity}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeletingFact(fact)}
                  aria-label={`Delete fact ${factToReadableString(fact)}`}
                  className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#EF4444] hover:bg-[#1E1E1E] shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {facts.length === 0 && (
              <p className="py-6 text-xs text-[#A3A3A3]">No stored relationships yet.</p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Inferred Relationships (Derived)</h2>
            <p className="text-xs text-[#A3A3A3]">
              Computed dynamically by active logical rules ({forwardResult.inferredFacts.length}) — not saved as ground facts
            </p>
          </div>

          <div className="divide-y divide-[#303030] max-h-[420px] overflow-y-auto">
            {forwardResult.inferredFacts.map((inf) => (
              <div key={inf.id} className="py-3 space-y-1">
                <div className="font-mono text-xs text-[#22C55E]">
                  {factToReadableString(inf)}
                </div>
                <div className="text-xs text-[#A3A3A3]">
                  Derived by {inf.derivedByRuleCode} · {inf.derivedByRuleName}
                </div>
              </div>
            ))}
            {forwardResult.inferredFacts.length === 0 && (
              <p className="py-6 text-xs text-[#A3A3A3]">
                No inferred relationships derived with current facts and enabled rules.
              </p>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deletingFact)}
        title="Delete Relationship Fact"
        message={
          deletingFact
            ? `Remove stored fact "${factToReadableString(deletingFact)}" from the knowledge base?`
            : ''
        }
        onCancel={() => setDeletingFact(null)}
        onConfirm={() => {
          if (deletingFact) {
            void deleteFact(deletingFact.id);
            setDeletingFact(null);
          }
        }}
      />
    </div>
  );
};
