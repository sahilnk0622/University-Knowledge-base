import React, { useState } from 'react';
import { CheckCircle2, Cpu, Play, XCircle } from 'lucide-react';
import { DerivationFlow } from '../components/DerivationFlow';
import { useUniverse } from '../context/UniverseContext';
import { useKnowledgeEngine } from '../hooks/useKnowledgeEngine';
import { factToReadableString } from '../knowledgeEngine/engine';

const SAMPLE_GOALS = [
  'course_available_to(Aarav, Machine_Learning)',
  'course_available_to(Aarav, ?course)',
  'faculty_associated_with(Dr_Meera, AIML)',
  'department_head(?faculty, AIML)',
  'belongs_to(?student, AIML)',
];

export const InferenceEnginePage: React.FC = () => {
  const { facts, rules, forwardResult } = useUniverse();
  const {
    forwardOutput,
    backwardOutput,
    isRunning,
    engineError,
    runServerForwardChaining,
    runServerBackwardChaining,
  } = useKnowledgeEngine();

  const [goalInput, setGoalInput] = useState('course_available_to(Aarav, Machine_Learning)');

  const activeForward = forwardOutput || forwardResult;

  const handleForwardRun = async () => {
    await runServerForwardChaining();
  };

  const handleBackwardRun = async (e?: React.FormEvent, customGoal?: string) => {
    e?.preventDefault();
    const goal = (customGoal || goalInput).trim();
    if (!goal) return;
    if (customGoal) setGoalInput(customGoal);
    await runServerBackwardChaining(goal);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Logical Inference Engine</h1>
        <p className="text-sm text-[#A3A3A3]">
          Execute data-driven Forward Chaining and goal-driven Backward Chaining with cycle-safe fixed-point termination.
        </p>
      </div>

      {engineError && (
        <div role="alert" className="p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]">
          {engineError}
        </div>
      )}

      {/* Section 1: Forward Chaining */}
      <section className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-white">1. Forward Chaining (Bottom-Up Closure)</h2>
            <p className="text-xs text-[#A3A3A3]">
              Starts from {facts.length} stored facts and applies {rules.filter((r) => r.enabled).length} active rules until no new conclusions can be derived.
            </p>
          </div>
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void handleForwardRun()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] disabled:opacity-50 whitespace-nowrap self-start sm:self-auto"
          >
            <Play className="w-4 h-4" />
            Run Forward Chaining
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-lg bg-[#1E1E1E] border border-[#303030]">
            <div className="text-xs text-[#A3A3A3]">Stored Facts Evaluated</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-1">
              {activeForward.storedFactsCount}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-[#1E1E1E] border border-[#303030]">
            <div className="text-xs text-[#A3A3A3]">New Facts Derived</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#22C55E] mt-1">
              {activeForward.inferredFacts.length}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-[#1E1E1E] border border-[#303030]">
            <div className="text-xs text-[#A3A3A3]">Fixed-Point Iterations</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#FFD600] mt-1">
              {activeForward.iterations}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white">Forward Chaining Derivation Log</h3>
          <div className="max-h-72 overflow-y-auto divide-y divide-[#303030] rounded-lg border border-[#303030] bg-[#1A1A1A] px-4">
            {activeForward.steps.map((step, idx) => (
              <div key={`${step.derivedFact.id}-${idx}`} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[#22C55E]">
                    {factToReadableString(step.derivedFact)}
                  </span>
                  <span className="font-mono text-[#A3A3A3]">
                    Pass {step.iteration} · {step.ruleCode}
                  </span>
                </div>
                <p className="text-xs text-[#A3A3A3]">{step.explanation}</p>
              </div>
            ))}
            {activeForward.steps.length === 0 && (
              <p className="py-6 text-xs text-[#A3A3A3]">
                No new conclusions derived. Ensure rules are enabled and ground facts exist.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Backward Chaining */}
      <section className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-white">2. Backward Chaining (Top-Down Goal Verification)</h2>
          <p className="text-xs text-[#A3A3A3]">
            Enter a logical goal predicate (ground or containing ?variables) to trace subgoals backward to stored facts.
          </p>
        </div>

        <form onSubmit={(e) => void handleBackwardRun(e)} className="flex flex-col sm:flex-row gap-3">
          <label htmlFor="backward-goal-input" className="sr-only">
            Goal predicate expression
          </label>
          <input
            id="backward-goal-input"
            type="text"
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            placeholder="e.g. course_available_to(Aarav, Machine_Learning)"
            className="flex-1 h-11 px-4 rounded-lg bg-[#1E1E1E] border border-[#303030] font-mono text-sm text-white focus:outline-none focus:border-[#FFD600]"
          />
          <button
            type="submit"
            disabled={isRunning || !goalInput.trim()}
            className="h-11 px-5 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] disabled:opacity-50 inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Cpu className="w-4 h-4" />
            Prove Goal
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {SAMPLE_GOALS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => void handleBackwardRun(undefined, g)}
              className="px-3 py-1.5 rounded-lg border border-[#303030] bg-[#1E1E1E] font-mono text-xs text-[#A3A3A3] hover:text-[#FFD600] hover:border-[#FFD600] transition-colors"
            >
              {g}
            </button>
          ))}
        </div>

        {backwardOutput && (
          <div className="space-y-5 pt-3 border-t border-[#303030]">
            <div className="flex items-center gap-2 text-sm font-semibold">
              {backwardOutput.proven ? (
                <span className="inline-flex items-center gap-2 text-[#22C55E]">
                  <CheckCircle2 className="w-5 h-5" />
                  Goal Proven ({backwardOutput.matchedFacts.length} matching conclusion
                  {backwardOutput.matchedFacts.length === 1 ? '' : 's'})
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 text-[#EF4444]">
                  <XCircle className="w-5 h-5" />
                  Goal Could Not Be Proven From Available Facts & Rules
                </span>
              )}
            </div>

            {backwardOutput.steps.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {backwardOutput.steps.map((s) => (
                  <div
                    key={`${s.stepNumber}-${s.title}`}
                    className="p-4 rounded-lg border border-[#303030] bg-[#1A1A1A] space-y-1"
                  >
                    <div className="text-xs font-mono text-[#FFD600]">
                      Step {s.stepNumber} · {s.title}
                    </div>
                    <div className="text-xs text-white">{s.description}</div>
                    {s.predicateNotation && (
                      <div className="text-[11px] font-mono text-[#A3A3A3]">{s.predicateNotation}</div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <DerivationFlow proofTrees={backwardOutput.proofTrees} />
          </div>
        )}
      </section>
    </div>
  );
};
