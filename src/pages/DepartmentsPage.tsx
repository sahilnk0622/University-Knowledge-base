import React, { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EntityModal } from '../components/EntityModal';
import { useUniverse } from '../context/UniverseContext';
import type { DepartmentRecord } from '../types/universe';

export const DepartmentsPage: React.FC = () => {
  const {
    departments,
    faculty,
    students,
    courses,
    isBusy,
    addDepartment,
    updateDepartment,
    deleteDepartment,
  } = useUniverse();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentRecord | null>(null);
  const [viewing, setViewing] = useState<DepartmentRecord | null>(null);
  const [deleting, setDeleting] = useState<DepartmentRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [departmentId, setDepartmentId] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [departmentHeadId, setDepartmentHeadId] = useState('');
  const [description, setDescription] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return departments.filter(
      (d) =>
        !q ||
        d.departmentName.toLowerCase().includes(q) ||
        d.departmentId.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q)
    );
  }, [departments, search]);

  const openCreateModal = () => {
    setEditing(null);
    setDepartmentId('');
    setDepartmentName('');
    setDepartmentHeadId('');
    setDescription('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (dept: DepartmentRecord) => {
    setEditing(dept);
    setDepartmentId(dept.departmentId);
    setDepartmentName(dept.departmentName);
    setDepartmentHeadId(dept.departmentHeadId);
    setDescription(dept.description);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (editing) {
        await updateDepartment(editing.id, {
          departmentName,
          departmentHeadId,
          description,
        });
      } else {
        await addDepartment({
          departmentId: departmentId.trim() || undefined,
          departmentName,
          departmentHeadId,
          description,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save department.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Departments</h1>
          <p className="text-sm text-[#A3A3A3]">
            Configure academic departments, leadership heads, and curriculum domains.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Department
        </button>
      </div>

      <div className="relative">
        <label htmlFor="department-search" className="sr-only">
          Search departments
        </label>
        <Search className="w-4 h-4 text-[#A3A3A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id="department-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search departments by name, ID, or description..."
          className="w-full h-10 pl-9 pr-4 rounded-lg bg-[#141414] border border-[#303030] text-sm text-white placeholder-[#A3A3A3] focus:outline-none focus:border-[#FFD600]"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((dept) => {
          const studentCount = students.filter((s) => s.departmentId === dept.departmentId).length;
          const courseCount = courses.filter((c) => c.departmentId === dept.departmentId).length;
          return (
            <div
              key={dept.id}
              className="rounded-xl border border-[#303030] bg-[#141414] p-5 flex flex-col justify-between gap-4 hover:border-[#FFD600]/60 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-[#FFD600]">{dept.departmentId}</div>
                    <h2 className="text-lg font-semibold text-white mt-0.5">{dept.departmentName}</h2>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewing(dept)}
                      aria-label={`View department ${dept.departmentName}`}
                      className="p-1.5 rounded-lg text-[#A3A3A3] hover:text-white hover:bg-[#1E1E1E]"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(dept)}
                      aria-label={`Edit department ${dept.departmentName}`}
                      className="p-1.5 rounded-lg text-[#A3A3A3] hover:text-[#FFD600] hover:bg-[#1E1E1E]"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(dept)}
                      aria-label={`Delete department ${dept.departmentName}`}
                      className="p-1.5 rounded-lg text-[#A3A3A3] hover:text-[#EF4444] hover:bg-[#1E1E1E]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#A3A3A3] leading-relaxed">{dept.description}</p>
              </div>

              <div className="pt-3 border-t border-[#303030] flex items-center justify-between text-xs text-[#A3A3A3]">
                <span>Head: {dept.departmentHeadName || 'Unassigned'}</span>
                <span className="font-mono tabular-nums text-white">
                  {studentCount} students · {courseCount} courses
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-xl border border-[#303030] bg-[#141414] p-10 text-center text-sm text-[#A3A3A3]">
          No departments match your search.
        </div>
      )}

      <EntityModal
        open={modalOpen}
        title={editing ? `Edit Department: ${editing.departmentName}` : 'Add New Department'}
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
              <label htmlFor="dept-id-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Department ID (optional)
              </label>
              <input
                id="dept-id-input"
                type="text"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                placeholder="e.g. data_science"
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              />
            </div>
          )}

          <div>
            <label htmlFor="dept-name-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Department Name
            </label>
            <input
              id="dept-name-input"
              type="text"
              required
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
              placeholder="e.g. Data Science"
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <div>
            <label htmlFor="dept-head-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Department Head
            </label>
            <select
              id="dept-head-input"
              value={departmentHeadId}
              onChange={(e) => setDepartmentHeadId(e.target.value)}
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

          <div>
            <label htmlFor="dept-desc-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Description
            </label>
            <textarea
              id="dept-desc-input"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the academic focus of this department..."
              className="w-full p-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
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
              {editing ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </form>
      </EntityModal>

      <EntityModal
        open={Boolean(viewing)}
        title={viewing ? `Department: ${viewing.departmentName}` : ''}
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <p className="text-[#A3A3A3]">{viewing.description}</p>
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#303030]">
              <div>
                <div className="text-xs text-[#A3A3A3]">Department ID</div>
                <div className="font-mono text-[#FFD600] mt-0.5">{viewing.departmentId}</div>
              </div>
              <div>
                <div className="text-xs text-[#A3A3A3]">Department Head</div>
                <div className="text-white mt-0.5">{viewing.departmentHeadName || 'Unassigned'}</div>
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-white mb-1.5">Students</div>
              <div className="text-xs text-[#A3A3A3]">
                {students
                  .filter((s) => s.departmentId === viewing.departmentId)
                  .map((s) => s.fullName)
                  .join(', ') || 'None recorded'}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-white mb-1.5">Courses Offered</div>
              <div className="text-xs text-[#A3A3A3]">
                {courses
                  .filter((c) => c.departmentId === viewing.departmentId)
                  .map((c) => `${c.courseName} (${c.courseCode})`)
                  .join(', ') || 'None recorded'}
              </div>
            </div>
          </div>
        )}
      </EntityModal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Department"
        message={
          deleting
            ? `Delete department "${deleting.departmentName}"? Associated stored facts will also be safely removed.`
            : ''
        }
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            void deleteDepartment(deleting.id);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
};
