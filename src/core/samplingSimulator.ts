/**
 * Deterministic Head vs Tail Sampling FinOps Simulator
 * Author: Jatin Sharma (https://jatinsh.netlify.app/)
 */

import { SamplingSimResult, SamplingStrategy } from '../types.js';

export class SamplingSimulator {
  static simulate(
    strategy: SamplingStrategy,
    totalTraces = 1_000_000,
    vendorRatePerGbUsd = 1.5
  ): SamplingSimResult {
    const errorTracesTotal = Math.round(totalTraces * 0.015); // 1.5% error rate
    const gbPerTrace = 0.000015; // ~15KB per trace

    if (strategy === '100-pct-head') {
      return {
        strategy,
        totalTraces,
        errorTracesTotal,
        errorTracesCaptured: errorTracesTotal,
        errorCapturePct: 100,
        tracesStored: totalTraces,
        estimatedMonthlyUsd: Math.round(totalTraces * gbPerTrace * 30 * vendorRatePerGbUsd)
      };
    }

    if (strategy === 'naive-10-pct-head') {
      const stored = Math.round(totalTraces * 0.1);
      const errCaptured = Math.round(errorTracesTotal * 0.1);
      return {
        strategy,
        totalTraces,
        errorTracesTotal,
        errorTracesCaptured: errCaptured,
        errorCapturePct: 10,
        tracesStored: stored,
        estimatedMonthlyUsd: Math.round(stored * gbPerTrace * 30 * vendorRatePerGbUsd)
      };
    }

    // intelligent-tail-sampling: 100% errors + 3% slow/healthy
    const healthyKept = Math.round((totalTraces - errorTracesTotal) * 0.04);
    const stored = errorTracesTotal + healthyKept;
    return {
      strategy,
      totalTraces,
      errorTracesTotal,
      errorTracesCaptured: errorTracesTotal,
      errorCapturePct: 100,
      tracesStored: stored,
      estimatedMonthlyUsd: Math.round(stored * gbPerTrace * 30 * vendorRatePerGbUsd)
    };
  }
}
