import { apiClient } from './client';

export interface AiGovernanceSnapshot {
  geminiRequests: number;
  geminiSuccesses: number;
  geminiFailures: number;
  geminiTimeouts: number;
  invalidResponses: number;
  fallbacks: number;
  averageLatencyMs: number;
  p95LatencyMs: number;
  decisionAssuranceResults: number;
  humanReviewRequired: number;
  generatedAt: string;
}

export const aiGovernanceApi = {
  getSnapshot: () => apiClient.get<AiGovernanceSnapshot>('/ai-governance/snapshot'),
};
