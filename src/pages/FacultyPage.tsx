import React, { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EntityModal } from '../components/EntityModal';
import { useUniverse } from '../context/UniverseContext';
import { factToReadableString } from '../knowledgeEngine/engine';
import type { FacultyRecord } from '../types/universe';

export const FacultyPage: React.FC = () => {
  const {
    faculty,
    departments,
    facts,
    forwardResult,
    isBusy,
    addFaculty,
    updateFaculty,
    deleteFaculty,
  } = useUniverse();

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FacultyRecord | null>(null);
  const [viewing, setViewing] = useState<FacultyRecord | null>(null);
  const [deleting, setDeleting] = useState<FacultyRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [facultyId, setFacultyId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [departmentId, setDepartmentId] = useState(departments[0]?.departmentId || '');
  const [designation, setDesignation] = useState('');
  const [specialization, setSpecialization] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faculty.filter((f) => {
      const matchesDept = deptFilter === 'all' || f.departmentId === deptFilter;
      const matchesSearch =
        !q ||
        f.fullName.toLowerCase().includes(q) ||
        f.specialization.toLowerCase().includes(q) ||
        f.departmentName.toLowerCase().includes(q);
      return matchesDept && matchesSearch;
    });
  }, [deptFilter, faculty, search]);

  const openCreateModal = () => {
    setEditing(null);
    setFacultyId('');
    setFullName('');
    setEmail('');
    setDepartmentId(departments[0]?.departmentId || '');
    setDesignation('Assistant Professor');
    setSpecialization('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (fac: FacultyRecord) => {
    setEditing(fac);
    setFacultyId(fac.facultyId);
    setFullName(fac.fullName);
    setEmail(fac.email);
    setDepartmentId(fac.departmentId);
    setDesignation(fac.designation);
    setSpecialization(fac.specialization);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (editing) {
        await updateFaculty(editing.id, {
          fullName,
          email,
          departmentId,
          designation,
          specialization,
        });
      } else {
        await addFaculty({
          facultyId: facultyId.trim() || undefined,
          fullName,
          email,
          departmentId,
          designation,
          specialization,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save faculty member.');
    }
  };

  const viewingFacts = useMemo(() => {
    if (!viewing) return { stored: [], inferred: [] };
    return {
      stored: facts.filter(
        (f) => f.subjectId === viewing.facultyId || f.objectId === viewing.facultyId
      ),
      inferred: forwardResult.inferredFacts.filter(
        (f) => f.subjectId === viewing.facultyId || f.objectId === viewing.facultyId
      ),
    };
  }, [facts, forwardResult.inferredFacts, viewing]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Faculty Members</h1>
          <p className="text-sm text-[#A3A3A3]">
            Manage faculty profiles, specializations, and academic department assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Faculty
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <label htmlFor="faculty-search" className="sr-only">
            Search faculty members
          </label>
          <Search className="w-4 h-4 text-[#A3A3A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="faculty-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by faculty name, specialization, or department..."
            className="w-full h-10 pl-9 pr-4 rounded-lg bg-[#141414] border border-[#303030] text-sm text-white placeholder-[#A3A3A3] focus:outline-none focus:border-[#FFD600]"
          />
        </div>
        <div>
          <label htmlFor="faculty-dept-filter" className="sr-only">
            Filter faculty by department
          </label>
          <select
            id="faculty-dept-filter"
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
                <th className="py-3 px-4 font-medium">Faculty ID</th>
                <th className="py-3 px-4 font-medium">Full Name</th>
                <th className="py-3 px-4 font-medium">Department</th>
                <th className="py-3 px-4 font-medium">Designation</th>
                <th className="py-3 px-4 font-medium">Specialization</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#303030] text-sm">
              {filtered.map((f) => (
                <tr key={f.id} className="hover:bg-[#1E1E1E]/60 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-[#FFD600]">{f.facultyId}</td>
                  <td className="py-3 px-4 font-medium text-white">{f.fullName}</td>
                  <td className="py-3 px-4 text-[#A3A3A3]">{f.departmentName}</td>
                  <td className="py-3 px-4 text-[#A3A3A3]">{f.designation}</td>
                  <td className="py-3 px-4 text-[#A3A3A3]">{f.specialization}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewing(f)}
                        aria-label={`View faculty ${f.fullName}`}
                        className="p-2 rounded-lg text-[#A3A3A3] hover:text-white hover:bg-[#1E1E1E]"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(f)}
                        aria-label={`Edit faculty ${f.fullName}`}
                        className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#FFD600] hover:bg-[#1E1E1E]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(f)}
                        aria-label={`Delete faculty ${f.fullName}`}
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
                    No faculty members match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <EntityModal
        open={modalOpen}
        title={editing ? `Edit Faculty: ${editing.fullName}` : 'Add New Faculty Member'}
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
              <label htmlFor="faculty-id-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Faculty ID (optional)
              </label>
              <input
                id="faculty-id-input"
                type="text"
                value={facultyId}
                onChange={(e) => setFacultyId(e.target.value)}
                placeholder="e.g. dr_kiran"
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              />
            </div>
          )}

          <div>
            <label htmlFor="faculty-name-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Full Name
            </label>
            <input
              id="faculty-name-input"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Dr. Kiran Rao"
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <div>
            <label htmlFor="faculty-email-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Email
            </label>
            <input
              id="faculty-email-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. kiran@universe.edu"
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <div>
            <label htmlFor="faculty-dept-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Department
            </label>
            <select
              id="faculty-dept-input"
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
            <label htmlFor="faculty-designation-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Designation
            </label>
            <input
              id="faculty-designation-input"
              type="text"
              required
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="e.g. Associate Professor"
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <div>
            <label htmlFor="faculty-spec-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Specialization
            </label>
            <input
              id="faculty-spec-input"
              type="text"
              required
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              placeholder="e.g. Knowledge Representation & NLP"
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            />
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
              {editing ? 'Save Changes' : 'Create Faculty'}
            </button>
          </div>
        </form>
      </EntityModal>

      <EntityModal
        open={Boolean(viewing)}
        title={viewing ? `Faculty Profile: ${viewing.fullName}` : ''}
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-4 pb-4 border-b border-[#303030]">
              <div>
                <div className="text-xs text-[#A3A3A3]">Faculty ID</div>
                <div className="font-mono text-[#FFD600] mt-0.5">{viewing.facultyId}</div>
              </div>
              <div>
                <div className="text-xs text-[#A3A3A3]">Department</div>
                <div className="text-white mt-0.5">{viewing.departmentName}</div>
              </div>
              <div>
                <div className="text-xs text-[#A3A3A3]">Designation</div>
                <div className="text-white mt-0.5">{viewing.designation}</div>
              </div>
              <div>
                <div className="text-xs text-[#A3A3A3]">Email</div>
                <div className="text-white mt-0.5">{viewing.email}</div>
              </div>
              <div className="col-span-2">
                <div className="text-xs text-[#A3A3A3]">Specialization</div>
                <div className="text-white mt-0.5">{viewing.specialization}</div>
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
              <div className="text-xs font-semibold text-white">Inferred Associations</div>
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
        title="Delete Faculty Member"
        message={
          deleting
            ? `Delete faculty member "${deleting.fullName}"? Any stored predicate facts referencing this faculty member will also be safely removed.`
            : ''
        }
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            void deleteFaculty(deleting.id);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
};
