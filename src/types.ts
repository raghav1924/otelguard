/**
 * OTelGuard Core Domain Types
 * Author: Jatin Sharma (https://jatinsh.netlify.app/)
 */

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export interface TelemetryProfile {
  name: string;
  dailySpansMillions: number;
  headSamplePct: number;
  tailSamplingEnabled: boolean;
  keepErrorTraces: boolean;
  latencyThresholdMs: number;
  metricLabels: string[];
  cardinalityLimit: number;
  piiAttributesPresent: boolean;
  memoryLimiterConfigured: boolean;
  batchProcessorEnabled: boolean;
  vendorRatePerGbUsd: number;
}

export interface OtelFinding {
  id: string;
  ruleId: string;
  severity: Severity;
  title: string;
  description: string;
  remediation: string;
}

export interface OtelAuditReport {
  name: string;
  healthScore: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'F';
  highCardinalityLabels: string[];
  estimatedDailySeries: number;
  estimatedMonthlyBillUsd: number;
  hardenedMonthlyBillUsd: number;
  monthlySavingsUsd: number;
  findings: OtelFinding[];
  hardenedCollectorYaml: string;
}

export type SamplingStrategy =
  | '100-pct-head'
  | 'naive-10-pct-head'
  | 'intelligent-tail-sampling';

export interface SamplingSimResult {
  strategy: SamplingStrategy;
  totalTraces: number;
  errorTracesTotal: number;
  errorTracesCaptured: number;
  errorCapturePct: number;
  tracesStored: number;
  estimatedMonthlyUsd: number;
}
