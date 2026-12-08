import { useCallback, useState } from 'react';
import { useUniverse } from '../context/UniverseContext';
import type {
  BackwardChainingResult,
  ForwardChainingResult,
  LogicalRule,
} from '../knowledgeEngine/types';
import { apiClient } from '../services/apiClient';

export function useKnowledgeEngine() {
  const { facts, rules } = useUniverse();
  const [forwardOutput, setForwardOutput] = useState<ForwardChainingResult | null>(null);
  const [backwardOutput, setBackwardOutput] = useState<BackwardChainingResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);

  const runServerForwardChaining = useCallback(async () => {
    setIsRunning(true);
    setEngineError(null);
    try {
      const res = await apiClient.runForwardChaining(facts, rules);
      setForwardOutput(res);
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Forward chaining failed.';
      setEngineError(msg);
      throw err;
    } finally {
      setIsRunning(false);
    }
  }, [facts, rules]);

  const runServerBackwardChaining = useCallback(
    async (goal: string) => {
      setIsRunning(true);
      setEngineError(null);
      try {
        const res = await apiClient.runBackwardChaining(goal, facts, rules);
        setBackwardOutput(res);
        return res;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Backward chaining failed.';
        setEngineError(msg);
        throw err;
      } finally {
        setIsRunning(false);
      }
    },
    [facts, rules]
  );

  const testSingleRule = useCallback(
    async (rule: LogicalRule) => {
      setIsRunning(true);
      setEngineError(null);
      try {
        return await apiClient.testRule(rule, facts);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Rule test failed.';
        setEngineError(msg);
        throw err;
      } finally {
        setIsRunning(false);
      }
    },
    [facts]
  );

  return {
    forwardOutput,
    backwardOutput,
    isRunning,
    engineError,
    runServerForwardChaining,
    runServerBackwardChaining,
    testSingleRule,
  };
}
