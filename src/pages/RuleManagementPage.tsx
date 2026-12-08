import React, { useState } from 'react';
import { FlaskConical, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EntityModal } from '../components/EntityModal';
import { useUniverse } from '../context/UniverseContext';
import { useKnowledgeEngine } from '../hooks/useKnowledgeEngine';
import {
  factToReadableString,
  SAMPLE_RULE_LIBRARY,
  type ForwardChainingResult,
  type LogicalRule,
} from '../knowledgeEngine/engine';

export const RuleManagementPage: React.FC = () => {
  const { rules, isBusy, addRule, updateRule, toggleRule, deleteRule } = useUniverse();
  const { testSingleRule } = useKnowledgeEngine();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LogicalRule | null>(null);
  const [deleting, setDeleting] = useState<LogicalRule | null>(null);
  const [testingRule, setTestingRule] = useState<LogicalRule | null>(null);
  const [testResult, setTestResult] = useState<ForwardChainingResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [ruleCode, setRuleCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [conditionsText, setConditionsText] = useState('');
  const [conclusion, setConclusion] = useState('');
  const [enabled, setEnabled] = useState(true);

  const openCreateModal = () => {
    setEditing(null);
    setRuleCode(`RULE_${rules.length + 1}`);
    setName('');
    setDescription('');
    setConditionsText('belongs_to(?student, ?department)\noffers(?department, ?course)');
    setConclusion('course_available_to(?student, ?course)');
    setEnabled(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (rule: LogicalRule) => {
    setEditing(rule);
    setRuleCode(rule.ruleCode);
    setName(rule.name);
    setDescription(rule.description);
    setConditionsText(rule.conditions.join('\n'));
    setConclusion(rule.conclusion);
    setEnabled(rule.enabled);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const conditions = conditionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      if (editing) {
        await updateRule(editing.id, {
          name,
          description,
          conditions,
          conclusion: conclusion.trim(),
          enabled,
        });
      } else {
        await addRule({
          ruleCode,
          name,
          description,
          conditions,
          conclusion: conclusion.trim(),
          enabled,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save rule.');
    }
  };

  const handleTestRule = async (rule: LogicalRule) => {
    setTestingRule(rule);
    setTestResult(null);
    try {
      const res = await testSingleRule(rule);
      setTestResult(res);
    } catch {
      setTestResult(null);
    }
  };

  const handleImportSample = async (sample: (typeof SAMPLE_RULE_LIBRARY)[number]) => {
    try {
      await addRule({
        ruleCode: sample.ruleCode,
        name: sample.name,
        description: sample.description,
        conditions: sample.conditions,
        conclusion: sample.conclusion,
        enabled: true,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Sample rule already imported.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Logical Rule Management</h1>
          <p className="text-sm text-[#A3A3A3]">
            Create, edit, toggle, and test IF-THEN inference rules evaluated by the Knowledge Engine.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Create Rule
        </button>
      </div>

      {/* Active Rule List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {rules.map((rule) => (
          <div
            key={rule.id}
            className="rounded-xl border border-[#303030] bg-[#141414] p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#FFD600]">{rule.ruleCode}</span>
                  <span className="text-[#A3A3A3]">·</span>
                  <span className={rule.enabled ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleTestRule(rule)}
                    aria-label={`Test rule ${rule.name}`}
                    className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#FFD600] hover:bg-[#1E1E1E]"
                    title="Test rule against existing facts"
                  >
                    <FlaskConical className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleRule(rule.id)}
                    aria-label={`${rule.enabled ? 'Disable' : 'Enable'} rule ${rule.name}`}
                    className={`p-2 rounded-lg hover:bg-[#1E1E1E] ${
                      rule.enabled ? 'text-[#22C55E]' : 'text-[#A3A3A3]'
                    }`}
                  >
                    <Power className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(rule)}
                    aria-label={`Edit rule ${rule.name}`}
                    className="p-2 rounded-lg text-[#A3A3A3] hover:text-white hover:bg-[#1E1E1E]"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(rule)}
                    aria-label={`Delete rule ${rule.name}`}
                    className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#EF4444] hover:bg-[#1E1E1E]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <h2 className="text-base font-semibold text-white">{rule.name}</h2>
              <p className="text-xs text-[#A3A3A3] leading-relaxed">{rule.description}</p>

              <div className="p-3.5 rounded-lg bg-[#1E1E1E] border border-[#303030] font-mono text-xs space-y-1.5">
                <div>
                  <span className="text-[#A3A3A3]">IF </span>
                  <span className="text-[#FACC15]">{rule.conditions.join(' ∧ ')}</span>
                </div>
                <div>
                  <span className="text-[#A3A3A3]">THEN </span>
                  <span className="text-[#22C55E]">{rule.conclusion}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Sample Rule Library */}
      <section className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-white">Sample Rule Library</h2>
          <p className="text-xs text-[#A3A3A3]">
            Import additional academic rules into the active inference engine.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SAMPLE_RULE_LIBRARY.map((sample) => {
            const alreadyAdded = rules.some((r) => r.ruleCode === sample.ruleCode);
            return (
              <div
                key={sample.ruleCode}
                className="p-4 rounded-lg border border-[#303030] bg-[#1A1A1A] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-xs font-mono text-[#FFD600]">{sample.ruleCode}</div>
                  <div className="text-sm font-semibold text-white">{sample.name}</div>
                  <div className="text-xs text-[#A3A3A3]">{sample.description}</div>
                  <div className="text-[11px] font-mono text-white pt-1">
                    {sample.conditions.join(' ∧ ')} ⇒ {sample.conclusion}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={alreadyAdded || isBusy}
                  onClick={() => void handleImportSample(sample)}
                  className="self-start px-3 py-1.5 rounded-lg border border-[#303030] bg-[#141414] text-xs font-semibold text-[#FFD600] hover:border-[#FFD600] disabled:opacity-40"
                >
                  {alreadyAdded ? 'Already Imported' : 'Import Rule'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Create / Edit Rule Modal */}
      <EntityModal
        open={modalOpen}
        title={editing ? `Edit Rule: ${editing.ruleCode}` : 'Create Logical Inference Rule'}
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
              <label htmlFor="rule-code-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
                Rule Code
              </label>
              <input
                id="rule-code-input"
                type="text"
                required
                value={ruleCode}
                onChange={(e) => setRuleCode(e.target.value)}
                placeholder="RULE_9"
                className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] font-mono text-sm text-white focus:outline-none focus:border-[#FFD600]"
              />
            </div>
          )}

          <div>
            <label htmlFor="rule-name-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Rule Name
            </label>
            <input
              id="rule-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Student Course Eligibility"
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <div>
            <label htmlFor="rule-desc-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Description
            </label>
            <textarea
              id="rule-desc-input"
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <div>
            <label htmlFor="rule-conditions-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Conditions (one predicate per line, use ?variables)
            </label>
            <textarea
              id="rule-conditions-input"
              required
              rows={3}
              value={conditionsText}
              onChange={(e) => setConditionsText(e.target.value)}
              className="w-full p-3 rounded-lg bg-[#1E1E1E] border border-[#303030] font-mono text-xs text-white focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <div>
            <label htmlFor="rule-conclusion-input" className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Conclusion Predicate
            </label>
            <input
              id="rule-conclusion-input"
              type="text"
              required
              value={conclusion}
              onChange={(e) => setConclusion(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#1E1E1E] border border-[#303030] font-mono text-xs text-white focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="rounded border-[#303030] accent-[#FFD600]"
            />
            Rule Enabled
          </label>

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
              {editing ? 'Save Changes' : 'Create Rule'}
            </button>
          </div>
        </form>
      </EntityModal>

      {/* Rule Test Output Modal */}
      <EntityModal
        open={Boolean(testingRule)}
        title={testingRule ? `Test Result: ${testingRule.ruleCode} – ${testingRule.name}` : ''}
        onClose={() => setTestingRule(null)}
      >
        {testResult ? (
          <div className="space-y-4">
            <div className="text-xs text-[#A3A3A3]">
              Evaluated against {testResult.storedFactsCount} stored facts · Derived{' '}
              <span className="text-[#22C55E] font-semibold">
                {testResult.inferredFacts.length}
              </span>{' '}
              conclusions.
            </div>
            {testResult.inferredFacts.length > 0 ? (
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                {testResult.inferredFacts.map((inf) => (
                  <li
                    key={inf.id}
                    className="p-2.5 rounded-lg bg-[#1E1E1E] border border-[#303030] font-mono text-xs text-[#22C55E]"
                  >
                    {factToReadableString(inf)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#A3A3A3]">
                No conclusions matched the current stored facts.
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-[#A3A3A3]">Testing rule against knowledge base...</p>
        )}
      </EntityModal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Inference Rule"
        message={
          deleting
            ? `Delete rule "${deleting.ruleCode} – ${deleting.name}" from the inference engine?`
            : ''
        }
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            void deleteRule(deleting.id);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
};
