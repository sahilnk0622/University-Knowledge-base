import React, { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EntityModal } from '../components/EntityModal';
import { useUniverse } from '../context/UniverseContext';
import { factToReadableString } from '../knowledgeEngine/engine';
import type { CourseRecord } from '../types/universe';

export const CoursesPage: React.FC = () => {
  const {
    courses,
    departments,
    faculty,
    facts,
    forwardResult,
    isBusy,
    addCourse,
    updateCourse,
    deleteCourse,
  } = useUniverse();

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CourseRecord | null>(null);
  const [viewing, setViewing] = useState<CourseRecord | null>(null);
  const [deleting, setDeleting] = useState<CourseRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [courseId, setCourseId] = useState('');
  const [courseName, setCourseName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [credits, setCredits] = useState(4);
  const [departmentId, setDepartmentId] = useState(departments[0]?.departmentId || '');
  const [assignedFacultyId, setAssignedFacultyId] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      const matchesDept = deptFilter === 'all' || c.departmentId === deptFilter;
      const matchesSearch =
        !q ||
        c.courseName.toLowerCase().includes(q) ||
        c.courseCode.toLowerCase().includes(q) ||
        c.departmentName.toLowerCase().includes(q);
      return matchesDept && matchesSearch;
    });
  }, [courses, deptFilter, search]);

  const openCreateModal = () => {
    setEditing(null);
    setCourseId('');
    setCourseName('');
    setCourseCode('');
    setCredits(4);
    setDepartmentId(departments[0]?.departmentId || '');
    setAssignedFacultyId(faculty[0]?.facultyId || '');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (course: CourseRecord) => {
    setEditing(course);
    setCourseId(course.courseId);
    setCourseName(course.courseName);
    setCourseCode(course.courseCode);
    setCredits(course.credits);
    setDepartmentId(course.departmentId);
    setAssignedFacultyId(course.assignedFacultyId);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (editing) {
        await updateCourse(editing.id, {
          courseName,
          courseCode,
          credits,
          departmentId,
          assignedFacultyId,
        });
      } else {
        await addCourse({
          courseId: courseId.trim() || undefined,
          courseName,
          courseCode,
          credits,
          departmentId,
          assignedFacultyId,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save course.');
    }
  };

  const viewingFacts = useMemo(() => {
    if (!viewing) return { stored: [], inferred: [] };
    return {
      stored: facts.filter(
        (f) => f.subjectId === viewing.courseId || f.objectId === viewing.courseId
      ),
      inferred: forwardResult.inferredFacts.filter(
        (f) => f.subjectId === viewing.courseId || f.objectId === viewing.courseId
      ),
    };
  }, [facts, forwardResult.inferredFacts, viewing]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Courses</h1>
          <p className="text-sm text-[#A3A3A3]">
            Manage curriculum offerings, course codes, credits, and faculty assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Course
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <label htmlFor="course-search" className="sr-only">
            Search courses
          </label>
          <Search className="w-4 h-4 text-[#A3A3A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="course-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by course name, code, or department..."
            className="w-full h-10 pl-9 pr-4 rounded-lg bg-[#141414] border border-[#303030] text-sm text-white placeholder-[#A3A3A3] focus:outline-none focus:border-[#FFD600]"
          />
        </div>
        <div>
          <label htmlFor="course-dept-filter" className="sr-only">
            Filter courses by department
          </label>
          <select
            id="course-dept-filter"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-10 px-3 rounded-lg bg-[#141414] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d.departmentId} value={d.departmentId}>
                {d.departmentName}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-[#303030] bg-[#141414] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#303030] text-xs text-[#A3A3A3]">
                <th className="py-3 px-4 font-medium">Code</th>
                <th className="py-3 px-4 font-medium">Course Name</th>
                <th className="py-3 px-4 font-medium">Department</th>
                <th className="py-3 px-4 font-medium">Assigned Faculty</th>
                <th className="py-3 px-4 font-medium text-right">Credits</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#303030] text-sm">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#1E1E1E]/60 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-[#FFD600]">{c.courseCode}</td>
                  <td className="py-3 px-4 font-medium text-white">{c.courseName}</td>
                  <td className="py-3 px-4 text-[#A3A3A3]">{c.departmentName}</td>
                  <td className="py-3 px-4 text-[#A3A3A3]">{c.assignedFacultyName || 'Unassigned'}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#A3A3A3]">
                    {c.credits}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewing(c)}
                        aria-label={`View course ${c.courseName}`}
                        className="p-2 rounded-lg text-[#A3A3A3] hover:text-white hover:bg-[#1E1E1E]"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        aria-label={`Edit course ${c.courseName}`}
                        className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#FFD600] hover:bg-[#1E1E1E]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(c)}
                        aria-label={`Delete course ${c.courseName}`}
                        className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#EF4444] hover:bg-[#1E1E1E]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-[#A3A3A3]">
                    No courses match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <EntityModal
        open={modalOpen}
        title={editing ? `Edit Course: ${editing.courseName}` : 'Add New Course'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && (
            <div role="alert" className="p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]">
              {formError}
            </div>
          )}

          {!editing && (
            <div>
              <label htmlFor="course-id-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Course ID (optional)
              </label>
              <input
                id="course-id-input"
                type="text"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                placeholder="e.g. deep_learning"
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              />
            </div>
          )}

          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <label htmlFor="course-name-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Course Name
              </label>
              <input
                id="course-name-input"
                type="text"
                required
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="e.g. Deep Learning"
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              />
            </div>
            <div>
              <label htmlFor="course-code-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Code
              </label>
              <input
                id="course-code-input"
                type="text"
                required
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                placeholder="AIML401"
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="course-dept-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Department
              </label>
              <select
                id="course-dept-input"
                required
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              >
                {departments.map((d) => (
                  <option key={d.departmentId} value={d.departmentId}>
                    {d.departmentName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="course-credits-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Credits
              </label>
              <input
                id="course-credits-input"
                type="number"
                min={1}
                max={12}
                required
                value={credits}
                onChange={(e) => setCredits(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="course-faculty-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Assigned Faculty
            </label>
            <select
              id="course-faculty-input"
              value={assignedFacultyId}
              onChange={(e) => setAssignedFacultyId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            >
              <option value="">Unassigned</option>
              {faculty.map((f) => (
                <option key={f.facultyId} value={f.facultyId}>
                  {f.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#303030] bg-[#1E1E1E] text-sm text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="px-4 py-2 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] disabled:opacity-50"
            >
              {editing ? 'Save Changes' : 'Create Course'}
            </button>
          </div>
        </form>
      </EntityModal>

      <EntityModal
        open={Boolean(viewing)}
        title={viewing ? `Course: ${viewing.courseName}` : ''}
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4 pb-4 border-b border-[#303030]">
              <div>
                <div className="text-xs text-[#A3A3A3]">Course Code</div>
                <div className="font-mono text-[#FFD600] mt-0.5">{viewing.courseCode}</div>
              </div>
              <div>
                <div className="text-xs text-[#A3A3A3]">Credits</div>
                <div className="font-mono text-white mt-0.5">{viewing.credits}</div>
              </div>
              <div>
                <div className="text-xs text-[#A3A3A3]">Department</div>
                <div className="text-white mt-0.5">{viewing.departmentName}</div>
              </div>
              <div>
                <div className="text-xs text-[#A3A3A3]">Faculty</div>
                <div className="text-white mt-0.5">{viewing.assignedFacultyName || 'Unassigned'}</div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-white">Stored Predicate Facts</div>
              <ul className="space-y-1 font-mono text-xs text-[#FACC15]">
                {viewingFacts.stored.map((f) => (
                  <li key={f.id}>{factToReadableString(f)}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-white">Inferred Availability & Responsibility</div>
              <ul className="space-y-1 font-mono text-xs text-[#22C55E]">
                {viewingFacts.inferred.map((f) => (
                  <li key={f.id}>
                    {factToReadableString(f)} <span className="text-[#A3A3A3]">({f.derivedByRuleCode})</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </EntityModal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Course"
        message={
          deleting
            ? `Delete course "${deleting.courseName}"? Associated stored facts will also be safely removed.`
            : ''
        }
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            void deleteCourse(deleting.id);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
};
