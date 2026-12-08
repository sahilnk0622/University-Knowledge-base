import React, { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EntityModal } from '../components/EntityModal';
import { useUniverse } from '../context/UniverseContext';
import { factToReadableString } from '../knowledgeEngine/engine';
import type { StudentRecord } from '../types/universe';
import { formatDateTime } from '../utils/formatters';

export const StudentsPage: React.FC = () => {
  const {
    students,
    departments,
    facts,
    forwardResult,
    isBusy,
    addStudent,
    updateStudent,
    deleteStudent,
  } = useUniverse();

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [viewing, setViewing] = useState<StudentRecord | null>(null);
  const [deleting, setDeleting] = useState<StudentRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [studentId, setStudentId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [departmentId, setDepartmentId] = useState(departments[0]?.departmentId || '');
  const [yearOfStudy, setYearOfStudy] = useState(1);
  const [semester, setSemester] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchesDept = deptFilter === 'all' || s.departmentId === deptFilter;
      const matchesSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.departmentName.toLowerCase().includes(q);
      return matchesDept && matchesSearch;
    });
  }, [deptFilter, search, students]);

  const openCreateModal = () => {
    setEditing(null);
    setStudentId('');
    setFullName('');
    setEmail('');
    setDepartmentId(departments[0]?.departmentId || '');
    setYearOfStudy(1);
    setSemester(1);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (student: StudentRecord) => {
    setEditing(student);
    setStudentId(student.studentId);
    setFullName(student.fullName);
    setEmail(student.email);
    setDepartmentId(student.departmentId);
    setYearOfStudy(student.yearOfStudy);
    setSemester(student.semester);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (editing) {
        await updateStudent(editing.id, {
          fullName,
          email,
          departmentId,
          yearOfStudy,
          semester,
        });
      } else {
        await addStudent({
          studentId: studentId.trim() || undefined,
          fullName,
          email,
          departmentId,
          yearOfStudy,
          semester,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save student.');
    }
  };

  const viewingFacts = useMemo(() => {
    if (!viewing) return { stored: [], inferred: [] };
    return {
      stored: facts.filter(
        (f) => f.subjectId === viewing.studentId || f.objectId === viewing.studentId
      ),
      inferred: forwardResult.inferredFacts.filter(
        (f) => f.subjectId === viewing.studentId || f.objectId === viewing.studentId
      ),
    };
  }, [facts, forwardResult.inferredFacts, viewing]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Students</h1>
          <p className="text-sm text-[#A3A3A3]">
            Manage student entities, department memberships, and encrypted contact records.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Student
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <label htmlFor="student-search" className="sr-only">
            Search students
          </label>
          <Search className="w-4 h-4 text-[#A3A3A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="student-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, ID, or department..."
            className="w-full h-10 pl-9 pr-4 rounded-lg bg-[#141414] border border-[#303030] text-sm text-white placeholder-[#A3A3A3] focus:outline-none focus:border-[#FFD600]"
          />
        </div>
        <div>
          <label htmlFor="student-dept-filter" className="sr-only">
            Filter by department
          </label>
          <select
            id="student-dept-filter"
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

      {/* Table */}
      <div className="rounded-xl border border-[#303030] bg-[#141414] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#303030] text-xs text-[#A3A3A3]">
                <th className="py-3 px-4 font-medium">Student ID</th>
                <th className="py-3 px-4 font-medium">Full Name</th>
                <th className="py-3 px-4 font-medium">Department</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium text-right">Year / Sem</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#303030] text-sm">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-[#1E1E1E]/60 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-[#FFD600]">{s.studentId}</td>
                  <td className="py-3 px-4 font-medium text-white">{s.fullName}</td>
                  <td className="py-3 px-4 text-[#A3A3A3]">{s.departmentName}</td>
                  <td className="py-3 px-4 text-[#A3A3A3]">{s.email || s.emailMasked}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#A3A3A3]">
                    Y{s.yearOfStudy} · S{s.semester}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewing(s)}
                        aria-label={`View student ${s.fullName}`}
                        className="p-2 rounded-lg text-[#A3A3A3] hover:text-white hover:bg-[#1E1E1E]"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(s)}
                        aria-label={`Edit student ${s.fullName}`}
                        className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#FFD600] hover:bg-[#1E1E1E]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(s)}
                        aria-label={`Delete student ${s.fullName}`}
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
                    No students match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <EntityModal
        open={modalOpen}
        title={editing ? `Edit Student: ${editing.fullName}` : 'Add New Student'}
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
              <label htmlFor="student-id-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Student ID (optional, auto-generated from name if blank)
              </label>
              <input
                id="student-id-input"
                type="text"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="e.g. ananya_01"
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              />
            </div>
          )}

          <div>
            <label htmlFor="student-name-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Full Name
            </label>
            <input
              id="student-name-input"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Ananya Verma"
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <div>
            <label htmlFor="student-email-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Email (AES-256-GCM Encrypted in Cloud Storage)
            </label>
            <input
              id="student-email-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. ananya@universe.edu"
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <div>
            <label htmlFor="student-dept-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Department
            </label>
            <select
              id="student-dept-input"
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="student-year-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Year of Study
              </label>
              <input
                id="student-year-input"
                type="number"
                min={1}
                max={8}
                required
                value={yearOfStudy}
                onChange={(e) => setYearOfStudy(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              />
            </div>
            <div>
              <label htmlFor="student-sem-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Semester
              </label>
              <input
                id="student-sem-input"
                type="number"
                min={1}
                max={16}
                required
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#303030] bg-[#1E1E1E] text-sm text-white hover:border-[#A3A3A3]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="px-4 py-2 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] disabled:opacity-50"
            >
              {editing ? 'Save Changes' : 'Create Student'}
            </button>
          </div>
        </form>
      </EntityModal>

      {/* Profile Modal */}
      <EntityModal
        open={Boolean(viewing)}
        title={viewing ? `Student Profile: ${viewing.fullName}` : ''}
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-4 pb-4 border-b border-[#303030]">
              <div>
                <div className="text-xs text-[#A3A3A3]">Student ID</div>
                <div className="font-mono text-[#FFD600] mt-0.5">{viewing.studentId}</div>
              </div>
              <div>
                <div className="text-xs text-[#A3A3A3]">Department</div>
                <div className="text-white mt-0.5">{viewing.departmentName}</div>
              </div>
              <div>
                <div className="text-xs text-[#A3A3A3]">Email</div>
                <div className="text-white mt-0.5">{viewing.email}</div>
              </div>
              <div>
                <div className="text-xs text-[#A3A3A3]">Academic Progress</div>
                <div className="text-white mt-0.5 font-mono tabular-nums">
                  Year {viewing.yearOfStudy} · Semester {viewing.semester}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-xs text-[#A3A3A3]">Created</div>
                <div className="text-white mt-0.5">{formatDateTime(viewing.createdAt)}</div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-white">Stored Predicate Facts</div>
              {viewingFacts.stored.length > 0 ? (
                <ul className="space-y-1.5 font-mono text-xs text-[#FACC15]">
                  {viewingFacts.stored.map((f) => (
                    <li key={f.id}>{factToReadableString(f)}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#A3A3A3]">No stored facts linked yet.</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-white">Inferred Knowledge (Forward Chaining)</div>
              {viewingFacts.inferred.length > 0 ? (
                <ul className="space-y-1.5 font-mono text-xs text-[#22C55E]">
                  {viewingFacts.inferred.map((f) => (
                    <li key={f.id}>
                      {factToReadableString(f)} <span className="text-[#A3A3A3]">({f.derivedByRuleCode})</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#A3A3A3]">No inferred conclusions derived yet.</p>
              )}
            </div>
          </div>
        )}
      </EntityModal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Student Record"
        message={
          deleting
            ? `Delete student "${deleting.fullName}"? Any stored predicate facts referencing this student will also be safely removed.`
            : ''
        }
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            void deleteStudent(deleting.id);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
};
