import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, CheckCircle2, Send } from 'lucide-react';
import { DerivationFlow } from '../components/DerivationFlow';
import { PREDEFINED_QUERIES } from '../config/demoDataset';
import { useUniverse } from '../context/UniverseContext';
import { factToReadableString, type QueryAnswerResult } from '../knowledgeEngine/engine';

export const QueryEnginePage: React.FC = () => {
  const { executeNaturalQuery, queryHistory } = useUniverse();
  const location = useLocation();
  const navState = location.state as { initialQuestion?: string } | null;

  const [question, setQuestion] = useState(navState?.initialQuestion || '');
  const [isQuerying, setIsQuerying] = useState(false);
  const [result, setResult] = useState<QueryAnswerResult | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);

  const runQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setQuestion(trimmed);
    setIsQuerying(true);
    setQueryError(null);
    try {
      const answer = await executeNaturalQuery(trimmed);
      setResult(answer);
    } catch (err) {
      setQueryError(err instanceof Error ? err.message : 'Failed to execute query.');
    } finally {
      setIsQuerying(false);
    }
  };

  useEffect(() => {
    if (navState?.initialQuestion) {
      void runQuestion(navState.initialQuestion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navState?.initialQuestion]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Ask the University Knowledge Base</h1>
        <p className="text-sm text-[#A3A3A3]">
          Translate natural-language questions into structured predicate queries, apply logical inference rules, and inspect the proof trace.
        </p>
      </div>

      {/* Query Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runQuestion(question);
        }}
        className="rounded-xl border border-[#303030] bg-[#141414] p-5 space-y-4"
      >
        <label htmlFor="nl-query-input" className="block text-xs font-medium text-[#A3A3A3]">
          Natural Language Question
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="nl-query-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Which courses are available to Aarav?"
            className="flex-1 h-11 px-4 rounded-lg bg-[#1E1E1E] border border-[#303030] text-sm text-white placeholder-[#A3A3A3] focus:outline-none focus:border-[#FFD600]"
          />
          <button
            type="submit"
            disabled={isQuerying || !question.trim()}
            className="h-11 px-6 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {isQuerying ? 'Reasoning...' : 'Execute Query'}
          </button>
        </div>

        {queryError && (
          <div role="alert" className="p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]">
            {queryError}
          </div>
        )}
      </form>

      {/* Predefined Query Suggestions */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-white">Predefined Query Suggestions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PREDEFINED_QUERIES.map((pq) => (
            <button
              key={pq}
              type="button"
              onClick={() => void runQuestion(pq)}
              className="text-left p-3.5 rounded-xl border border-[#303030] bg-[#141414] hover:border-[#FFD600] transition-colors text-xs text-white flex items-start justify-between gap-2"
            >
              <span className="leading-relaxed">{pq}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#FFD600] shrink-0 mt-0.5" />
            </button>
          ))}
        </div>
      </section>

      {/* Answer & Explainable Reasoning Result */}
      {result && (
        <section
          data-testid="query-result-panel"
          className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-6"
        >
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 pb-5 border-b border-[#303030]">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium">
                {result.status === 'answered' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#22C55E]">
                    <CheckCircle2 className="w-4 h-4" />
                    Verified Answer
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <AlertCircle className="w-4 h-4" />
                    Insufficient Knowledge Base Coverage
                  </span>
                )}
                <span className="text-[#A3A3A3]">·</span>
                <span className="text-[#A3A3A3] capitalize">
                  Mode: {result.reasoningMode} chaining
                </span>
              </div>
              <div className="text-xl font-bold text-white">{result.answer}</div>
            </div>

            <div className="bg-[#1E1E1E] border border-[#303030] rounded-lg px-3 py-2 text-xs font-mono text-[#FFD600] shrink-0">
              Query: {result.structuredQuery}
            </div>
          </div>

          {result.status === 'answered' && (
            <>
              {/* Supporting Facts & Rules */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-white">
                    Supporting Facts ({result.supportingFacts.length})
                  </h3>
                  <div className="divide-y divide-[#303030] rounded-lg border border-[#303030] bg-[#1A1A1A] px-4">
                    {result.supportingFacts.map((f) => (
                      <div key={f.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-[#FACC15]">{factToReadableString(f)}</span>
                        <span className="text-[#A3A3A3]">{f.category}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-white">
                    Applied Inference Rules ({result.appliedRules.length})
                  </h3>
                  {result.appliedRules.length > 0 ? (
                    <div className="space-y-2">
                      {result.appliedRules.map((r) => (
                        <div
                          key={r.id}
                          className="p-3 rounded-lg border border-[#303030] bg-[#1A1A1A] space-y-1"
                        >
                          <div className="text-xs font-semibold text-[#FFD600]">
                            {r.ruleCode.replace('_', ' ')} – {r.name}
                          </div>
                          <div className="text-xs text-[#A3A3A3]">{r.description}</div>
                          <div className="text-[11px] font-mono text-white pt-1">
                            {r.conditions.join(' ∧ ')} ⇒ {r.conclusion}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded-lg border border-[#303030] bg-[#1A1A1A] text-xs text-[#A3A3A3]">
                      Answered directly from stored ground-truth predicate facts without multi-step rule derivation.
                    </div>
                  )}
                </div>
              </div>

              {/* Step-by-Step Explanation */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-white">Step-by-Step Logical Derivation</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {result.explanationSteps.map((step) => (
                    <div
                      key={`${step.stepNumber}-${step.title}`}
                      className="p-4 rounded-lg border border-[#303030] bg-[#1A1A1A] space-y-1.5"
                    >
                      <div className="text-xs font-mono text-[#FFD600]">
                        Step {step.stepNumber} · {step.title}
                      </div>
                      <div className="text-xs text-white leading-relaxed">{step.description}</div>
                      {step.predicateNotation && (
                        <div className="text-[11px] font-mono text-[#A3A3A3] break-words">
                          {step.predicateNotation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* React Flow Derivation Graph */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-white">Interactive Inference Visualization</h3>
                <DerivationFlow proofTrees={result.proofTrees} />
              </div>
            </>
          )}
        </section>
      )}

      {/* Query History */}
      {queryHistory.length > 0 && (
        <section className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Recent Query History</h2>
          <div className="divide-y divide-[#303030]">
            {queryHistory.slice(0, 6).map((qh) => (
              <div
                key={qh.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => void runQuestion(qh.question)}
                    className="text-sm font-medium text-white hover:text-[#FFD600] text-left"
                  >
                    {qh.question}
                  </button>
                  <div className="text-xs text-[#A3A3A3]">{qh.answer}</div>
                </div>
                <div className="text-xs font-mono text-[#A3A3A3] shrink-0">
                  {qh.structuredQuery}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
