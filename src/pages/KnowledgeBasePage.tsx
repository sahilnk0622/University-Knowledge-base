import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useUniverse } from '../context/UniverseContext';
import { factToReadableString } from '../knowledgeEngine/engine';
import type { KnowledgeFact } from '../knowledgeEngine/types';
import { formatDateTime } from '../utils/formatters';

type ExplorerTab = 'stored' | 'inferred' | 'rules';
type SortField = 'predicate' | 'subject' | 'createdAt';

export const KnowledgeBasePage: React.FC = () => {
  const { facts, rules, forwardResult, deleteFact } = useUniverse();

  const [activeTab, setActiveTab] = useState<ExplorerTab>('stored');
  const [search, setSearch] = useState('');
  const [predicateFilter, setPredicateFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortAsc, setSortAsc] = useState(false);
  const [deletingFact, setDeletingFact] = useState<KnowledgeFact | null>(null);

  const uniquePredicates = useMemo(() => {
    const source = activeTab === 'inferred' ? forwardResult.inferredFacts : facts;
    return Array.from(new Set(source.map((f) => f.predicate))).sort();
  }, [activeTab, facts, forwardResult.inferredFacts]);

  const filteredStored = useMemo(() => {
    const q = search.trim().toLowerCase();
    return facts
      .filter((f) => {
        const matchesPred = predicateFilter === 'all' || f.predicate === predicateFilter;
        const matchesSearch =
          !q ||
          f.predicate.toLowerCase().includes(q) ||
          f.subjectLabel.toLowerCase().includes(q) ||
          f.objectLabel.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q);
        return matchesPred && matchesSearch;
      })
      .sort((a, b) => {
        const cmp =
          sortField === 'predicate'
            ? a.predicate.localeCompare(b.predicate)
            : sortField === 'subject'
            ? a.subjectLabel.localeCompare(b.subjectLabel)
            : a.createdAt.localeCompare(b.createdAt);
        return sortAsc ? cmp : -cmp;
      });
  }, [facts, predicateFilter, search, sortAsc, sortField]);

  const filteredInferred = useMemo(() => {
    const q = search.trim().toLowerCase();
    return forwardResult.inferredFacts.filter((f) => {
      const matchesPred = predicateFilter === 'all' || f.predicate === predicateFilter;
      const matchesSearch =
        !q ||
        f.predicate.toLowerCase().includes(q) ||
        f.subjectLabel.toLowerCase().includes(q) ||
        f.objectLabel.toLowerCase().includes(q) ||
        (f.derivedByRuleName || '').toLowerCase().includes(q);
      return matchesPred && matchesSearch;
    });
  }, [forwardResult.inferredFacts, predicateFilter, search]);

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rules.filter(
      (r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.ruleCode.toLowerCase().includes(q) ||
        r.conclusion.toLowerCase().includes(q)
    );
  }, [rules, search]);

  const handleSortToggle = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Knowledge Base Explorer</h1>
        <p className="text-sm text-[#A3A3A3]">
          Inspect ground predicate facts, dynamically inferred conclusions, and logical rules.
        </p>
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="tablist" aria-label="Knowledge Base Views" className="inline-flex p-1 rounded-lg bg-[#141414] border border-[#303030] gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stored'}
            onClick={() => {
              setActiveTab('stored');
              setPredicateFilter('all');
            }}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'stored'
                ? 'bg-[#FFD600] text-[#080808]'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
          >
            Stored Facts ({facts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'inferred'}
            onClick={() => {
              setActiveTab('inferred');
              setPredicateFilter('all');
            }}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'inferred'
                ? 'bg-[#FFD600] text-[#080808]'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
          >
            Inferred Facts ({forwardResult.inferredFacts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rules'}
            onClick={() => setActiveTab('rules')}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'rules'
                ? 'bg-[#FFD600] text-[#080808]'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
          >
            Logical Rules ({rules.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 flex-1 max-w-xl justify-end">
          <div className="relative flex-1 min-w-[200px]">
            <label htmlFor="kb-search" className="sr-only">
              Search knowledge base
            </label>
            <Search className="w-4 h-4 text-[#A3A3A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="kb-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search predicates, subjects, objects..."
              className="w-full h-10 pl-9 pr-4 rounded-lg bg-[#141414] border border-[#303030] text-sm text-white placeholder-[#A3A3A3] focus:outline-none focus:border-[#FFD600]"
            />
          </div>
          {activeTab !== 'rules' && (
            <div>
              <label htmlFor="kb-pred-filter" className="sr-only">
                Filter by predicate
              </label>
              <select
                id="kb-pred-filter"
                value={predicateFilter}
                onChange={(e) => setPredicateFilter(e.target.value)}
                className="h-10 px-3 rounded-lg bg-[#141414] border border-[#303030] text-sm text-white focus:outline-none focus:border-[#FFD600]"
              >
                <option value="all">All Predicates</option>
                {uniquePredicates.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Tab 1: Stored Facts */}
      {activeTab === 'stored' && (
        <div className="rounded-xl border border-[#303030] bg-[#141414] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#303030] text-xs text-[#A3A3A3]">
                  <th className="py-3 px-4 font-medium">Logical Predicate</th>
                  <th className="py-3 px-4 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSortToggle('predicate')}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Predicate <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSortToggle('subject')}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Subject <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 font-medium">Object</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Source Entity</th>
                  <th className="py-3 px-4 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSortToggle('createdAt')}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Created <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#303030] text-sm">
                {filteredStored.map((fact) => (
                  <tr key={fact.id} className="hover:bg-[#1E1E1E]/60">
                    <td className="py-3 px-4 font-mono text-xs text-[#FFD600]">
                      {factToReadableString(fact)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-white">{fact.predicate}</td>
                    <td className="py-3 px-4 text-white">{fact.subjectLabel}</td>
                    <td className="py-3 px-4 text-white">{fact.objectLabel}</td>
                    <td className="py-3 px-4 text-[#A3A3A3]">{fact.category}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#A3A3A3]">{fact.sourceEntity}</td>
                    <td className="py-3 px-4 text-xs text-[#A3A3A3] tabular-nums">
                      {formatDateTime(fact.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDeletingFact(fact)}
                        aria-label={`Delete stored fact ${factToReadableString(fact)}`}
                        className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#EF4444] hover:bg-[#1E1E1E]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredStored.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-[#A3A3A3]">
                      No stored facts match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Inferred Facts */}
      {activeTab === 'inferred' && (
        <div className="rounded-xl border border-[#303030] bg-[#141414] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#303030] bg-[#1A1A1A] text-xs text-[#A3A3A3]">
            Inferred facts are derived ephemerally by the Forward Chaining engine and are never permanently saved as original ground facts.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#303030] text-xs text-[#A3A3A3]">
                  <th className="py-3 px-4 font-medium">Derived Predicate</th>
                  <th className="py-3 px-4 font-medium">Subject</th>
                  <th className="py-3 px-4 font-medium">Object</th>
                  <th className="py-3 px-4 font-medium">Derived By Rule</th>
                  <th className="py-3 px-4 font-medium text-right">Iteration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#303030] text-sm">
                {filteredInferred.map((inf) => (
                  <tr key={inf.id} className="hover:bg-[#1E1E1E]/60">
                    <td className="py-3 px-4 font-mono text-xs text-[#22C55E]">
                      {factToReadableString(inf)}
                    </td>
                    <td className="py-3 px-4 text-white">{inf.subjectLabel}</td>
                    <td className="py-3 px-4 text-white">{inf.objectLabel}</td>
                    <td className="py-3 px-4 text-xs text-[#A3A3A3]">
                      {inf.derivedByRuleCode} · {inf.derivedByRuleName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#A3A3A3]">
                      Pass {inf.iteration || 1}
                    </td>
                  </tr>
                ))}
                {filteredInferred.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-[#A3A3A3]">
                      No inferred conclusions match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Logical Rules */}
      {activeTab === 'rules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-xl border border-[#303030] bg-[#141414] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-mono text-[#FFD600]">{rule.ruleCode}</div>
                <div
                  className={`text-xs font-medium ${
                    rule.enabled ? 'text-[#22C55E]' : 'text-[#EF4444]'
                  }`}
                >
                  {rule.enabled ? 'Active' : 'Disabled'}
                </div>
              </div>
              <h3 className="text-base font-semibold text-white">{rule.name}</h3>
              <p className="text-xs text-[#A3A3A3] leading-relaxed">{rule.description}</p>
              <div className="p-3 rounded-lg bg-[#1E1E1E] border border-[#303030] font-mono text-xs space-y-1">
                <div className="text-[#FACC15]">IF {rule.conditions.join(' ∧ ')}</div>
                <div className="text-[#22C55E]">THEN {rule.conclusion}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingFact)}
        title="Delete Stored Fact"
        message={
          deletingFact
            ? `Delete "${factToReadableString(deletingFact)}" from the stored knowledge base?`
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
