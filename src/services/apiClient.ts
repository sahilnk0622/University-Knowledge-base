import { auth } from '../config/firebase';
import type {
  BackwardChainingResult,
  EntityReference,
  ForwardChainingResult,
  KnowledgeFact,
  LogicalRule,
  QueryAnswerResult,
} from '../knowledgeEngine/types';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const currentUser = auth.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const headers = await getAuthHeaders();
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || `Request failed with status ${response.status}`);
  }
  return (await response.json()) as T;
}

export const apiClient = {
  runForwardChaining(facts: KnowledgeFact[], rules: LogicalRule[]): Promise<ForwardChainingResult> {
    return postJson<ForwardChainingResult>('/api/krr/forward', { facts, rules });
  },

  runBackwardChaining(
    goal: string,
    facts: KnowledgeFact[],
    rules: LogicalRule[]
  ): Promise<BackwardChainingResult> {
    return postJson<BackwardChainingResult>('/api/krr/backward', { goal, facts, rules });
  },

  runNaturalQuery(
    question: string,
    entities: EntityReference[],
    facts: KnowledgeFact[],
    rules: LogicalRule[]
  ): Promise<QueryAnswerResult> {
    return postJson<QueryAnswerResult>('/api/krr/query', {
      question,
      entities,
      facts,
      rules,
    });
  },

  testRule(rule: LogicalRule, facts: KnowledgeFact[]): Promise<ForwardChainingResult> {
    return postJson<ForwardChainingResult>('/api/krr/rules/test', { rule, facts });
  },

  async encryptFields(values: string[]): Promise<string[]> {
    const res = await postJson<{ encrypted: string[] }>('/api/crypto/encrypt', { values });
    return res.encrypted;
  },

  async decryptFields(values: string[]): Promise<string[]> {
    const res = await postJson<{ decrypted: string[] }>('/api/crypto/decrypt', { values });
    return res.decrypted;
  },
};
