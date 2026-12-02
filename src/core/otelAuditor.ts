/**
 * OTelGuard 10-Rule Cardinality, FinOps & OTel Collector Auditor
 * Author: Jatin Sharma (https://jatinsh.netlify.app/)
 */

import { OtelAuditReport, OtelFinding, Severity, TelemetryProfile } from '../types.js';

const HIGH_CARDINALITY_LABELS = new Set([
  'user_id',
  'request_id',
  'trace_id',
  'span_id',
  'session_id',
  'email',
  'ip',
  'client_ip',
  'url',
  'http.url',
  'order_id'
]);

const SEVERITY_PENALTY: Record<Severity, number> = {
  critical: 24,
  high: 14,
  medium: 8,
  low: 4
};

function computeGrade(score: number): OtelAuditReport['grade'] {
  if (score >= 93) return 'A+';
  if (score >= 82) return 'A';
  if (score >= 68) return 'B';
  if (score >= 50) return 'C';
  return 'F';
}

export class OtelAuditor {
  static getBuiltInProfiles(): TelemetryProfile[] {
    return [
      {
        name: 'bill-shock-monolith',
        dailySpansMillions: 250,
        headSamplePct: 100,
        tailSamplingEnabled: false,
        keepErrorTraces: true,
        latencyThresholdMs: 0,
        metricLabels: ['service', 'status_code', 'user_id', 'request_id', 'http.url'],
        cardinalityLimit: 50000,
        piiAttributesPresent: true,
        memoryLimiterConfigured: false,
        batchProcessorEnabled: false,
        vendorRatePerGbUsd: 1.5
      },
      {
        name: 'blind-head-sampled-api',
        dailySpansMillions: 120,
        headSamplePct: 10,
        tailSamplingEnabled: false,
        keepErrorTraces: false,
        latencyThresholdMs: 0,
        metricLabels: ['service', 'route', 'status_code', 'session_id'],
        cardinalityLimit: 2000,
        piiAttributesPresent: false,
        memoryLimiterConfigured: true,
        batchProcessorEnabled: true,
        vendorRatePerGbUsd: 1.25
      },
      {
        name: 'tail-sampled-production',
        dailySpansMillions: 250,
        headSamplePct: 100,
        tailSamplingEnabled: true,
        keepErrorTraces: true,
        latencyThresholdMs: 500,
        metricLabels: ['service', 'route_template', 'status_class'],
        cardinalityLimit: 2000,
        piiAttributesPresent: false,
        memoryLimiterConfigured: true,
        batchProcessorEnabled: true,
        vendorRatePerGbUsd: 1.5
      }
    ];
  }

  static audit(profile: TelemetryProfile): OtelAuditReport {
    const findings: OtelFinding[] = [];
    const badLabels = profile.metricLabels.filter((l) =>
      HIGH_CARDINALITY_LABELS.has(l.trim().toLowerCase())
    );

    if (badLabels.length > 0) {
      findings.push({
        id: 'og-001',
        ruleId: 'OG-001',
        severity: 'critical',
        title: `Metric Cardinality Explosion (${badLabels.join(', ')})`,
        description: `High-cardinality attributes (${badLabels.join(', ')}) are attached to metric labels, creating millions of unique time series.`,
        remediation: 'Move user/request IDs to trace span attributes and strip them from metrics via OTel transform processor.'
      });
    }

    if (!profile.tailSamplingEnabled && profile.headSamplePct >= 50) {
      findings.push({
        id: 'og-002',
        ruleId: 'OG-002',
        severity: 'critical',
        title: `100% / High Head Sampling (${profile.headSamplePct}%) Without Tail Sampling`,
        description: 'Ingesting routine 200 OK spans at high volume causes extreme vendor bill shock.',
        remediation: 'Deploy tail_sampling processor: keep 100% errors/slow traces and 2–5% of healthy traffic.'
      });
    }

    if (!profile.memoryLimiterConfigured) {
      findings.push({
        id: 'og-003',
        ruleId: 'OG-003',
        severity: 'critical',
        title: 'Missing memory_limiter Processor in OTel Collector',
        description: 'Without memory_limiter first in the pipeline, traffic bursts trigger collector OOMKilled crashes.',
        remediation: 'Add memory_limiter (limit_percentage: 80, spike_limit_percentage: 25) as the first processor.'
      });
    }

    if (profile.piiAttributesPresent) {
      findings.push({
        id: 'og-004',
        ruleId: 'OG-004',
        severity: 'high',
        title: 'Unredacted PII Attributes in Telemetry',
        description: 'Emails, IPs, or authorization headers are exported raw to observability backends.',
        remediation: 'Redact sensitive attributes in the collector transform processor before export.'
      });
    }

    if (profile.cardinalityLimit > 2000) {
      findings.push({
        id: 'og-005',
        ruleId: 'OG-005',
        severity: 'high',
        title: `Excessive SDK Cardinality Limit (${profile.cardinalityLimit})`,
        description: 'Limits above OTel SDK default (2,000) risk application heap exhaustion.',
        remediation: 'Cap metric stream cardinality at <= 2000.'
      });
    }

    if (!profile.keepErrorTraces) {
      findings.push({
        id: 'og-006',
        ruleId: 'OG-006',
        severity: 'high',
        title: 'Head Sampling Drops Error Traces',
        description: 'Probabilistic head sampling discards 90%+ of production errors before inspection.',
        remediation: 'Add status_code: ERROR policy in tail_sampling to retain 100% of failed traces.'
      });
    }

    if (!profile.batchProcessorEnabled) {
      findings.push({
        id: 'og-007',
        ruleId: 'OG-007',
        severity: 'medium',
        title: 'Missing batch Processor',
        description: 'Unbatched span exports saturate collector network sockets and CPU.',
        remediation: 'Enable batch processor (send_batch_size: 1024, timeout: 5s).'
      });
    }

    if (profile.tailSamplingEnabled && profile.latencyThresholdMs <= 0) {
      findings.push({
        id: 'og-008',
        ruleId: 'OG-008',
        severity: 'medium',
        title: 'Missing Latency Tail-Sampling Policy',
        description: 'Slow outlier traces may be dropped if only error policies are configured.',
        remediation: 'Add latency: { threshold_ms: 500 } policy to tail_sampling.'
      });
    }

    // Series & Monthly Bill Estimates
    // ~1.5 KB per span average
    const baseDailyGb = (profile.dailySpansMillions * 1_000_000 * 1500) / (1024 ** 3);
    const effectiveSampleRatio = profile.tailSamplingEnabled
      ? 0.08
      : Math.max(0.01, profile.headSamplePct / 100);
    const estimatedMonthlyBillUsd = Math.round(
      baseDailyGb * effectiveSampleRatio * 30 * profile.vendorRatePerGbUsd
    );
    const hardenedMonthlyBillUsd = Math.round(baseDailyGb * 0.08 * 30 * profile.vendorRatePerGbUsd);
    const monthlySavingsUsd = Math.max(0, estimatedMonthlyBillUsd - hardenedMonthlyBillUsd);
    const estimatedDailySeries =
      badLabels.length > 0 ? Math.min(5_000_000, 120 * Math.pow(35, badLabels.length)) : 1200;

    let score = 100;
    for (const f of findings) {
      score -= SEVERITY_PENALTY[f.severity];
    }
    score = Math.max(0, Math.min(100, score));

    const hardenedCollectorYaml = `# OTelGuard Hardened otel-collector-config.yaml
processors:
  memory_limiter:
    check_interval: 1s
    limit_percentage: 80
    spike_limit_percentage: 25
  transform/strip_high_cardinality:
    metric_statements:
      - context: datapoint
        statements:
          - delete_key(attributes, "user_id")
          - delete_key(attributes, "request_id")
  tail_sampling:
    decision_wait: 10s
    policies:
      - name: errors-policy
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: slow-traces
        type: latency
        latency: { threshold_ms: 500 }
      - name: healthy-baseline
        type: probabilistic
        probabilistic: { sampling_percentage: 2 }
  batch:
    send_batch_size: 1024
    timeout: 5s`;

    return {
      name: profile.name,
      healthScore: score,
      grade: computeGrade(score),
      highCardinalityLabels: badLabels,
      estimatedDailySeries,
      estimatedMonthlyBillUsd,
      hardenedMonthlyBillUsd,
      monthlySavingsUsd,
      findings,
      hardenedCollectorYaml
    };
  }

  static toMarkdown(report: OtelAuditReport): string {
    const lines = [
      `# OTelGuard Audit — \`${report.name}\``,
      '',
      `- **Health Score:** ${report.healthScore}/100 (**Grade ${report.grade}**)`,
      `- **Estimated Monthly Ingest Bill:** $${report.estimatedMonthlyBillUsd.toLocaleString()}/mo (Hardened: $${report.hardenedMonthlyBillUsd.toLocaleString()}/mo)`,
      `- **Potential Monthly Savings:** $${report.monthlySavingsUsd.toLocaleString()}/mo`,
      `- **Estimated Metric Time Series:** ${report.estimatedDailySeries.toLocaleString()}`,
      '',
      `## Findings (${report.findings.length})`,
      ''
    ];
    for (const f of report.findings) {
      lines.push(`- **[${f.severity.toUpperCase()}] ${f.ruleId}:** ${f.title} — ${f.remediation}`);
    }
    return lines.join('\n');
  }
}
